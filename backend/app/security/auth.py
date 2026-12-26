from fastapi import Header, HTTPException, status
from app.config import get_settings


def require_admin(x_admin_token: str | None = Header(default=None)) -> None:
    """Protect ingestion/evaluation mutation endpoints with an admin token."""
    settings = get_settings()
    if settings.public_demo_mode:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrative operations are disabled in public demo mode.",
        )
    if not x_admin_token or x_admin_token != settings.admin_api_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing X-Admin-Token header.",
        )
