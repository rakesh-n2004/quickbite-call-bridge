import hashlib
import hmac
import re
import secrets
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.qb_deps import get_current_qb_user, require_customer, require_partner
from app.core.redis_client import redis_client
from app.core.security import create_access_token, hash_password, verify_password
from app.models.quickbite import CustomerAddress, DeliveryPartnerProfile, QBUser
from app.schemas.quickbite_auth import (
    AddressCreateRequest,
    AddressResponse,
    AvailabilityUpdateRequest,
    CustomerRegisterRequest,
    PartnerProfileResponse,
    PartnerRegisterRequest,
    ProfileUpdateRequest,
    QBAuthResponse,
    QBLoginRequest,
    QBProfileResponse,
    QBUserResponse,
    VerifyPhoneRequest,
)

router = APIRouter(tags=["QuickBite Auth & Profiles"])


def _normalize_digits(phone: str) -> str:
    digits = re.sub(r"\D", "", phone)
    if len(digits) < 7:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Please provide a valid mobile number.",
        )
    return digits


def _hash_phone(phone: str) -> str:
    digits = _normalize_digits(phone)
    return hmac.new(
        settings.jwt_secret_key.encode("utf-8"),
        digits.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def _mask_phone(phone: str) -> str:
    digits = _normalize_digits(phone)
    return f"{'*' * max(len(digits) - 4, 6)}{digits[-4:]}"


def _build_profile(db: Session, user: QBUser) -> QBProfileResponse:
    addresses: list[AddressResponse] = []
    partner_profile: PartnerProfileResponse | None = None

    if user.role == "customer":
        rows = db.scalars(
            select(CustomerAddress)
            .where(CustomerAddress.user_id == user.id)
            .order_by(CustomerAddress.is_default.desc(), CustomerAddress.created_at.desc())
        ).all()
        addresses = [AddressResponse.model_validate(a) for a in rows]
    else:
        pp = db.scalar(
            select(DeliveryPartnerProfile).where(DeliveryPartnerProfile.user_id == user.id)
        )
        if pp is not None:
            partner_profile = PartnerProfileResponse.model_validate(pp)

    return QBProfileResponse(
        user=QBUserResponse.model_validate(user),
        addresses=addresses,
        partner_profile=partner_profile,
    )


def _issue_dev_otp(user_id: uuid.UUID) -> tuple[str | None, str]:
    otp = str(secrets.randbelow(900000) + 100000)
    redis_client.setex(f"qb:otp:{user_id}", 600, otp)
    if settings.environment.lower() == "development":
        return otp, "Development mode: SMS gateway not configured. Use dev_otp_code to verify phone."
    return None, "Verification code sent to your mobile number."


@router.post("/auth/register/customer", response_model=QBAuthResponse, status_code=status.HTTP_201_CREATED)
def register_customer(payload: CustomerRegisterRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    phone_hash = _hash_phone(payload.phone)

    if db.scalar(select(QBUser).where(QBUser.email == email)):
        raise HTTPException(status_code=409, detail="An account with this email already exists.")
    if db.scalar(select(QBUser).where(QBUser.phone_hash == phone_hash)):
        raise HTTPException(status_code=409, detail="An account with this mobile number already exists.")

    user = QBUser(
        role="customer",
        full_name=payload.full_name.strip(),
        email=email,
        phone_hash=phone_hash,
        phone_masked=_mask_phone(payload.phone),
        password_hash=hash_password(payload.password),
        preferred_language=payload.preferred_language,
        is_phone_verified=False,
    )
    db.add(user)
    db.flush()

    if payload.initial_address is not None:
        addr = CustomerAddress(
            user_id=user.id,
            label=payload.initial_address.label.strip(),
            address_line=payload.initial_address.address_line.strip(),
            landmark=payload.initial_address.landmark.strip() if payload.initial_address.landmark else None,
            city=payload.initial_address.city.strip(),
            pincode=payload.initial_address.pincode.strip() if payload.initial_address.pincode else None,
            is_default=True,
        )
        db.add(addr)

    db.commit()
    db.refresh(user)

    dev_otp, note = _issue_dev_otp(user.id)
    token = create_access_token(
        subject=str(user.id),
        organization_id=str(user.id),
        role=user.role,
        expires_minutes=720,
    )
    return QBAuthResponse(
        access_token=token,
        profile=_build_profile(db, user),
        verification_note=note,
        dev_otp_code=dev_otp,
    )


@router.post("/auth/register/partner", response_model=QBAuthResponse, status_code=status.HTTP_201_CREATED)
def register_partner(payload: PartnerRegisterRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    phone_hash = _hash_phone(payload.phone)

    if db.scalar(select(QBUser).where(QBUser.email == email)):
        raise HTTPException(status_code=409, detail="An account with this email already exists.")
    if db.scalar(select(QBUser).where(QBUser.phone_hash == phone_hash)):
        raise HTTPException(status_code=409, detail="An account with this mobile number already exists.")

    user = QBUser(
        role="delivery_partner",
        full_name=payload.full_name.strip(),
        email=email,
        phone_hash=phone_hash,
        phone_masked=_mask_phone(payload.phone),
        password_hash=hash_password(payload.password),
        preferred_language=payload.preferred_language,
        is_phone_verified=False,
    )
    db.add(user)
    db.flush()

    db.add(
        DeliveryPartnerProfile(
            user_id=user.id,
            vehicle_type=payload.vehicle_type.strip(),
            vehicle_number=payload.vehicle_number.strip().upper() if payload.vehicle_number else None,
            is_online=False,
        )
    )
    db.commit()
    db.refresh(user)

    dev_otp, note = _issue_dev_otp(user.id)
    token = create_access_token(
        subject=str(user.id),
        organization_id=str(user.id),
        role=user.role,
        expires_minutes=720,
    )
    return QBAuthResponse(
        access_token=token,
        profile=_build_profile(db, user),
        verification_note=note,
        dev_otp_code=dev_otp,
    )


@router.post("/auth/login/quickbite", response_model=QBAuthResponse)
def login_quickbite(payload: QBLoginRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    user = db.scalar(select(QBUser).where(QBUser.email == email))
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    if user.role != payload.expected_role:
        raise HTTPException(
            status_code=403,
            detail=f"This email is registered as a {user.role.replace('_', ' ')}. Use the matching login tab.",
        )
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is disabled.")

    token = create_access_token(
        subject=str(user.id),
        organization_id=str(user.id),
        role=user.role,
        expires_minutes=720,
    )
    return QBAuthResponse(access_token=token, profile=_build_profile(db, user))


@router.post("/auth/verify-phone", response_model=QBProfileResponse)
def verify_phone(
    payload: VerifyPhoneRequest,
    user: QBUser = Depends(get_current_qb_user),
    db: Session = Depends(get_db),
):
    key = f"qb:otp:{user.id}"
    stored = redis_client.get(key)
    if not stored or not hmac.compare_digest(stored, payload.otp_code.strip()):
        raise HTTPException(status_code=400, detail="Invalid or expired verification code.")
    user.is_phone_verified = True
    db.commit()
    db.refresh(user)
    redis_client.delete(key)
    return _build_profile(db, user)


@router.post("/auth/resend-otp")
def resend_otp(user: QBUser = Depends(get_current_qb_user)):
    if user.is_phone_verified:
        return {"message": "Phone is already verified.", "dev_otp_code": None}
    dev_otp, note = _issue_dev_otp(user.id)
    return {"message": note, "dev_otp_code": dev_otp}


@router.get("/profile/me", response_model=QBProfileResponse)
def get_my_profile(
    user: QBUser = Depends(get_current_qb_user),
    db: Session = Depends(get_db),
):
    return _build_profile(db, user)


@router.put("/profile/me", response_model=QBProfileResponse)
def update_my_profile(
    payload: ProfileUpdateRequest,
    user: QBUser = Depends(get_current_qb_user),
    db: Session = Depends(get_db),
):
    if payload.full_name is not None:
        user.full_name = payload.full_name.strip()
    if payload.preferred_language is not None:
        user.preferred_language = payload.preferred_language

    if user.role == "delivery_partner":
        pp = db.scalar(
            select(DeliveryPartnerProfile).where(DeliveryPartnerProfile.user_id == user.id)
        )
        if pp is not None:
            if payload.vehicle_type is not None:
                pp.vehicle_type = payload.vehicle_type.strip()
            if payload.vehicle_number is not None:
                pp.vehicle_number = payload.vehicle_number.strip().upper() or None

    db.commit()
    db.refresh(user)
    return _build_profile(db, user)


@router.post("/customer/addresses", response_model=AddressResponse, status_code=status.HTTP_201_CREATED)
def add_address(
    payload: AddressCreateRequest,
    user: QBUser = Depends(require_customer),
    db: Session = Depends(get_db),
):
    if payload.is_default:
        existing = db.scalars(
            select(CustomerAddress).where(CustomerAddress.user_id == user.id)
        ).all()
        for row in existing:
            row.is_default = False

    addr = CustomerAddress(
        user_id=user.id,
        label=payload.label.strip(),
        address_line=payload.address_line.strip(),
        landmark=payload.landmark.strip() if payload.landmark else None,
        city=payload.city.strip(),
        pincode=payload.pincode.strip() if payload.pincode else None,
        is_default=payload.is_default,
    )
    db.add(addr)
    db.commit()
    db.refresh(addr)
    return AddressResponse.model_validate(addr)


@router.delete("/customer/addresses/{address_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_address(
    address_id: uuid.UUID,
    user: QBUser = Depends(require_customer),
    db: Session = Depends(get_db),
):
    addr = db.scalar(
        select(CustomerAddress).where(
            CustomerAddress.id == address_id,
            CustomerAddress.user_id == user.id,
        )
    )
    if addr is None:
        raise HTTPException(status_code=404, detail="Address not found.")
    db.delete(addr)
    db.commit()


@router.patch("/partner/availability", response_model=PartnerProfileResponse)
def update_availability(
    payload: AvailabilityUpdateRequest,
    user: QBUser = Depends(require_partner),
    db: Session = Depends(get_db),
):
    pp = db.scalar(
        select(DeliveryPartnerProfile).where(DeliveryPartnerProfile.user_id == user.id)
    )
    if pp is None:
        raise HTTPException(status_code=404, detail="Partner profile not found.")
    pp.is_online = payload.is_online
    db.commit()
    db.refresh(pp)
    return PartnerProfileResponse.model_validate(pp)