"""Loads server/.env into os.environ (stdlib only). Variables already set in the shell win."""
import os
import ssl

_PATH = os.path.join(os.path.dirname(__file__), ".env")

if os.path.exists(_PATH):
    with open(_PATH, encoding="utf-8") as f:
        for line in f:
            key, sep, value = line.strip().partition("=")
            if sep and value and not key.startswith("#"):
                os.environ.setdefault(key.strip(), value.strip().strip("\"'"))

# Python from python.org on macOS can ship without root certificates, so HTTPS calls fail.
# Use the system's bundle in that case (verification stays on).
_defaults = ssl.get_default_verify_paths()
if not (_defaults.cafile and os.path.exists(_defaults.cafile)) and os.path.exists("/etc/ssl/cert.pem"):
    os.environ.setdefault("SSL_CERT_FILE", "/etc/ssl/cert.pem")
