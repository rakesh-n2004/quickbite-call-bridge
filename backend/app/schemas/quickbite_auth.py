import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field

SupportedLang = Literal["en", "kn", "hi", "ta", "te", "ml"]


class AddressCreateRequest(BaseModel):
    label: str = Field(default="Home", min_length=2, max_length=40)
    address_line: str = Field(..., min_length=5, max_length=255)
    landmark: str | None = Field(default=None, max_length=160)
    city: str = Field(default="Bengaluru", min_length=2, max_length=80)
    pincode: str | None = Field(default=None, max_length=16)
    is_default: bool = False


class AddressResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    label: str
    address_line: str
    landmark: str | None
    city: str
    pincode: str | None
    is_default: bool
    created_at: datetime


class PartnerProfileResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    vehicle_type: str
    vehicle_number: str | None
    is_online: bool
    total_completed: int
    total_earnings_inr: float


class QBUserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    role: str
    full_name: str
    email: EmailStr
    phone_masked: str
    preferred_language: str
    is_phone_verified: bool
    is_active: bool
    created_at: datetime


class QBProfileResponse(BaseModel):
    user: QBUserResponse
    addresses: list[AddressResponse] = []
    partner_profile: PartnerProfileResponse | None = None


class CustomerRegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    phone: str = Field(..., min_length=7, max_length=24)
    password: str = Field(..., min_length=8, max_length=72)
    preferred_language: SupportedLang = "en"
    initial_address: AddressCreateRequest | None = None


class PartnerRegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    phone: str = Field(..., min_length=7, max_length=24)
    password: str = Field(..., min_length=8, max_length=72)
    preferred_language: SupportedLang = "kn"
    vehicle_type: str = Field(default="Scooter / Bike", min_length=2, max_length=60)
    vehicle_number: str | None = Field(default=None, max_length=40)


class QBLoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=72)
    expected_role: Literal["customer", "delivery_partner"]


class VerifyPhoneRequest(BaseModel):
    otp_code: str = Field(..., min_length=6, max_length=6)


class ProfileUpdateRequest(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    preferred_language: SupportedLang | None = None
    vehicle_type: str | None = Field(default=None, min_length=2, max_length=60)
    vehicle_number: str | None = Field(default=None, max_length=40)


class AvailabilityUpdateRequest(BaseModel):
    is_online: bool


class QBAuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    profile: QBProfileResponse
    verification_note: str | None = None
    dev_otp_code: str | None = None