import re
import secrets

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.core.security import create_access_token, hash_password, verify_password
from app.models.organization import AuditLog, Organization, OrganizationUser
from app.schemas.auth import (
    AuthResponse,
    LoginRequest,
    MeResponse,
    OrganizationRegisterRequest,
    OrganizationResponse,
    UserResponse,
)

router = APIRouter(tags=["Authentication & Organizations"])


def build_org_slug(company_name: str) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", company_name.lower()).strip("-") or "org"
    suffix = secrets.token_hex(3)
    return f"{base[:120]}-{suffix}"


@router.post("/organizations/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register_organization(
    payload: OrganizationRegisterRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    normalized_email = payload.email.strip().lower()
    existing = db.scalar(select(OrganizationUser).where(OrganizationUser.email == normalized_email))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    org = Organization(
        name=payload.company_name.strip(),
        slug=build_org_slug(payload.company_name),
        contact_email=normalized_email,
        verification_status="pending",
    )
    db.add(org)
    db.flush()

    user = OrganizationUser(
        organization_id=org.id,
        full_name=payload.full_name.strip(),
        email=normalized_email,
        password_hash=hash_password(payload.password),
        role="owner",
    )
    db.add(user)
    db.flush()

    db.add(
        AuditLog(
            organization_id=org.id,
            actor_user_id=user.id,
            action="organization.registered",
            resource_type="organization",
            resource_id=str(org.id),
            details={"company_name": org.name},
            ip_address=request.client.host if request.client else None,
        )
    )
    db.commit()
    db.refresh(org)
    db.refresh(user)

    token = create_access_token(
        subject=str(user.id),
        organization_id=str(org.id),
        role=user.role,
    )
    return AuthResponse(
        access_token=token,
        user=UserResponse.model_validate(user),
        organization=OrganizationResponse.model_validate(org),
    )


@router.post("/auth/login", response_model=AuthResponse)
def login(
    payload: LoginRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    normalized_email = payload.email.strip().lower()
    user = db.scalar(select(OrganizationUser).where(OrganizationUser.email == normalized_email))
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is disabled.")

    org = db.get(Organization, user.organization_id)
    if not org or not org.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Organization is inactive.")

    db.add(
        AuditLog(
            organization_id=org.id,
            actor_user_id=user.id,
            action="auth.login",
            resource_type="user",
            resource_id=str(user.id),
            ip_address=request.client.host if request.client else None,
        )
    )
    db.commit()

    token = create_access_token(
        subject=str(user.id),
        organization_id=str(org.id),
        role=user.role,
    )
    return AuthResponse(
        access_token=token,
        user=UserResponse.model_validate(user),
        organization=OrganizationResponse.model_validate(org),
    )


@router.get("/auth/me", response_model=MeResponse)
def get_me(
    current_user: OrganizationUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    org = db.get(Organization, current_user.organization_id)
    return MeResponse(
        user=UserResponse.model_validate(current_user),
        organization=OrganizationResponse.model_validate(org),
    )
