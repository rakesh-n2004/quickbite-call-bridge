import secrets
import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from typing import Literal

import jwt
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.qb_deps import get_current_qb_user, require_customer, require_partner
from app.core.redis_client import redis_client
from app.models.qb_orders import (
    MenuItem,
    QBAiSummary,
    QBCallEvent,
    QBCommSession,
    QBOrder,
    QBOrderItem,
    Restaurant,
)
from app.models.quickbite import DeliveryPartnerProfile, QBUser

router = APIRouter(tags=["QuickBite Orders & Comm Sessions"])

ALLOWED_PARTNER_TRANSITIONS: dict[str, str] = {
    "partner_assigned": "reached_restaurant",
    "reached_restaurant": "picked_up",
    "picked_up": "on_the_way",
    "on_the_way": "reached_customer",
    "reached_customer": "delivered",
}


class OrderItemInput(BaseModel):
    menu_item_id: uuid.UUID
    quantity: int = Field(..., ge=1, le=20)


class CreateOrderRequest(BaseModel):
    restaurant_id: uuid.UUID
    items: list[OrderItemInput] = Field(..., min_length=1)
    delivery_address: str = Field(..., min_length=5, max_length=350)
    delivery_note: str = Field(default="", max_length=250)
    payment_method: Literal["simulated_upi", "simulated_card", "cod"] = "simulated_upi"


class StatusUpdateRequest(BaseModel):
    status: Literal[
        "reached_restaurant",
        "picked_up",
        "on_the_way",
        "reached_customer",
        "delivered",
    ]


class ConsentUpdateRequest(BaseModel):
    consent_granted: bool
    recording_enabled: bool | None = None
    transcription_enabled: bool | None = None
    translation_enabled: bool | None = None


def _unique_code(db: Session, model, column_name: str, prefix: str) -> str:
    col = getattr(model, column_name)
    for _ in range(10):
        candidate = f"{prefix}-{secrets.token_hex(4).upper()}"
        if not db.scalar(select(model.id).where(col == candidate)):
            return candidate
    raise RuntimeError(f"Unable to generate unique {prefix} code.")


def _serialize_order(db: Session, order: QBOrder) -> dict:
    restaurant = db.get(Restaurant, order.restaurant_id)
    customer = db.get(QBUser, order.customer_id)
    partner = db.get(QBUser, order.delivery_partner_id) if order.delivery_partner_id else None
    partner_profile = (
        db.scalar(select(DeliveryPartnerProfile).where(DeliveryPartnerProfile.user_id == partner.id))
        if partner
        else None
    )
    items = db.scalars(select(QBOrderItem).where(QBOrderItem.order_id == order.id)).all()
    comm = db.scalar(select(QBCommSession).where(QBCommSession.order_id == order.id))

    summaries = []
    if comm:
        rows = db.scalars(
            select(QBAiSummary)
            .where(QBAiSummary.session_id == comm.id)
            .order_by(QBAiSummary.created_at.desc())
        ).all()
        summaries = [
            {
                "id": str(s.id),
                "summary_text": s.summary_text,
                "delivery_instructions": s.delivery_instructions or [],
                "customer_requests": s.customer_requests or [],
                "issues_identified": s.issues_identified or [],
                "provider_mode": s.provider_mode,
                "created_at": s.created_at.isoformat(),
            }
            for s in rows
        ]

    return {
        "id": str(order.id),
        "order_code": order.order_code,
        "status": order.status,
        "payment_method": order.payment_method,
        "payment_status": order.payment_status,
        "delivery_address": order.delivery_address,
        "delivery_note": order.delivery_note,
        "item_total_inr": float(order.item_total_inr),
        "tax_inr": float(order.tax_inr),
        "delivery_fee_inr": float(order.delivery_fee_inr),
        "total_inr": float(order.total_inr),
        "delivery_payout_inr": float(order.delivery_payout_inr),
        "distance_km": float(order.distance_km),
        "created_at": order.created_at.isoformat(),
        "updated_at": order.updated_at.isoformat(),
        "restaurant": {
            "id": str(restaurant.id),
            "name": restaurant.name,
            "area": restaurant.area,
            "cuisine": restaurant.cuisine,
            "delivery_time_mins": restaurant.delivery_time_mins,
        }
        if restaurant
        else None,
        # Personal phone numbers are NEVER exposed unmasked
        "customer": {
            "id": str(customer.id),
            "name": customer.full_name,
            "phone_masked": customer.phone_masked,
            "preferred_language": customer.preferred_language,
        }
        if customer
        else None,
        "delivery_partner": {
            "id": str(partner.id),
            "name": partner.full_name,
            "phone_masked": partner.phone_masked,
            "preferred_language": partner.preferred_language,
            "vehicle_type": partner_profile.vehicle_type if partner_profile else "Scooter / Bike",
            "vehicle_number": partner_profile.vehicle_number if partner_profile else None,
        }
        if partner
        else None,
        "items": [
            {
                "id": str(it.id),
                "name": it.item_name,
                "unit_price_inr": float(it.unit_price_inr),
                "quantity": it.quantity,
            }
            for it in items
        ],
        "comm_session": {
            "session_code": comm.session_code,
            "customer_comm_id": comm.customer_comm_id,
            "delivery_comm_id": comm.delivery_comm_id,
            "status": comm.status,
            "recording_enabled": comm.recording_enabled,
            "transcription_enabled": comm.transcription_enabled,
            "translation_enabled": comm.translation_enabled,
            "customer_consent": comm.customer_consent,
            "delivery_consent": comm.delivery_consent,
            "expires_at": comm.expires_at.isoformat(),
            "ai_summaries": summaries,
        }
        if comm
        else None,
    }


@router.get("/restaurants")
def list_restaurants(
    search: str | None = Query(default=None),
    veg_only: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    rows = db.scalars(select(Restaurant).where(Restaurant.is_open.is_(True))).all()
    q = search.strip().lower() if search else ""
    result = []
    for r in rows:
        if veg_only and not r.is_veg_only:
            continue
        menu = db.scalars(select(MenuItem).where(MenuItem.restaurant_id == r.id)).all()
        if q:
            matches_rest = q in r.name.lower() or q in r.cuisine.lower() or q in r.area.lower()
            matches_item = any(q in m.name.lower() or q in m.category.lower() for m in menu)
            if not (matches_rest or matches_item):
                continue
        result.append(
            {
                "id": str(r.id),
                "name": r.name,
                "cuisine": r.cuisine,
                "rating": float(r.rating),
                "delivery_time_mins": r.delivery_time_mins,
                "area": r.area,
                "offer_text": r.offer_text,
                "is_veg_only": r.is_veg_only,
                "image_url": r.image_url,
                "is_sample_catalog": True,
                "recommended_items": [
                    {
                        "id": str(m.id),
                        "name": m.name,
                        "price_inr": float(m.price_inr),
                        "is_veg": m.is_veg,
                    }
                    for m in menu
                    if m.is_recommended
                ][:2],
            }
        )
    return {"restaurants": result}


@router.get("/restaurants/{restaurant_id}")
def get_restaurant_detail(restaurant_id: uuid.UUID, db: Session = Depends(get_db)):
    restaurant = db.get(Restaurant, restaurant_id)
    if not restaurant:
        raise HTTPException(status_code=404, detail="Restaurant not found.")
    menu = db.scalars(
        select(MenuItem).where(MenuItem.restaurant_id == restaurant.id, MenuItem.is_available.is_(True))
    ).all()
    return {
        "restaurant": {
            "id": str(restaurant.id),
            "name": restaurant.name,
            "cuisine": restaurant.cuisine,
            "rating": float(restaurant.rating),
            "delivery_time_mins": restaurant.delivery_time_mins,
            "area": restaurant.area,
            "offer_text": restaurant.offer_text,
            "is_veg_only": restaurant.is_veg_only,
            "image_url": restaurant.image_url,
            "is_sample_catalog": True,
        },
        "menu": [
            {
                "id": str(m.id),
                "name": m.name,
                "description": m.description,
                "category": m.category,
                "price_inr": float(m.price_inr),
                "is_veg": m.is_veg,
                "is_recommended": m.is_recommended,
            }
            for m in menu
        ],
    }


@router.post("/orders", status_code=status.HTTP_201_CREATED)
def create_order(
    payload: CreateOrderRequest,
    user: QBUser = Depends(require_customer),
    db: Session = Depends(get_db),
):
    restaurant = db.get(Restaurant, payload.restaurant_id)
    if not restaurant:
        raise HTTPException(status_code=404, detail="Restaurant not found.")

    item_total = Decimal("0.00")
    line_items: list[tuple[MenuItem, int]] = []
    for entry in payload.items:
        menu_item = db.scalar(
            select(MenuItem).where(
                MenuItem.id == entry.menu_item_id,
                MenuItem.restaurant_id == restaurant.id,
                MenuItem.is_available.is_(True),
            )
        )
        if not menu_item:
            raise HTTPException(status_code=400, detail="One or more menu items are invalid.")
        item_total += Decimal(str(menu_item.price_inr)) * entry.quantity
        line_items.append((menu_item, entry.quantity))

    tax = (item_total * Decimal("0.05")).quantize(Decimal("0.01"))
    delivery_fee = Decimal("29.00")
    total = (item_total + tax + delivery_fee).quantize(Decimal("0.01"))
    payment_status = "pending_cod" if payload.payment_method == "cod" else "simulated_paid"

    order = QBOrder(
        order_code=_unique_code(db, QBOrder, "order_code", "ORD"),
        customer_id=user.id,
        restaurant_id=restaurant.id,
        delivery_address=payload.delivery_address.strip(),
        delivery_note=payload.delivery_note.strip(),
        payment_method=payload.payment_method,
        payment_status=payment_status,
        status="placed",
        item_total_inr=item_total,
        tax_inr=tax,
        delivery_fee_inr=delivery_fee,
        total_inr=total,
        delivery_payout_inr=Decimal("38.00"),
        distance_km=Decimal("2.40"),
    )
    db.add(order)
    db.flush()

    for menu_item, qty in line_items:
        db.add(
            QBOrderItem(
                order_id=order.id,
                menu_item_id=menu_item.id,
                item_name=menu_item.name,
                unit_price_inr=menu_item.price_inr,
                quantity=qty,
            )
        )

    db.commit()
    db.refresh(order)
    return {"order": _serialize_order(db, order)}


@router.get("/orders/my")
def get_customer_orders(
    user: QBUser = Depends(require_customer),
    db: Session = Depends(get_db),
):
    rows = db.scalars(
        select(QBOrder).where(QBOrder.customer_id == user.id).order_by(QBOrder.created_at.desc())
    ).all()
    return {"orders": [_serialize_order(db, o) for o in rows]}


@router.get("/partner/orders/available")
def get_available_orders(
    user: QBUser = Depends(require_partner),
    db: Session = Depends(get_db),
):
    pp = db.scalar(select(DeliveryPartnerProfile).where(DeliveryPartnerProfile.user_id == user.id))
    if not pp or not pp.is_online:
        return {"orders": [], "is_online": False}
    rows = db.scalars(
        select(QBOrder)
        .where(QBOrder.status == "placed", QBOrder.delivery_partner_id.is_(None))
        .order_by(QBOrder.created_at.desc())
    ).all()
    return {"orders": [_serialize_order(db, o) for o in rows], "is_online": True}


@router.get("/partner/orders/my")
def get_partner_orders(
    user: QBUser = Depends(require_partner),
    db: Session = Depends(get_db),
):
    rows = db.scalars(
        select(QBOrder)
        .where(QBOrder.delivery_partner_id == user.id)
        .order_by(QBOrder.created_at.desc())
    ).all()
    pp = db.scalar(select(DeliveryPartnerProfile).where(DeliveryPartnerProfile.user_id == user.id))
    return {
        "orders": [_serialize_order(db, o) for o in rows],
        "stats": {
            "is_online": pp.is_online if pp else False,
            "total_completed": pp.total_completed if pp else 0,
            "total_earnings_inr": float(pp.total_earnings_inr) if pp else 0.0,
            "active_count": sum(1 for o in rows if o.status not in ("delivered", "cancelled")),
        },
    }


@router.post("/partner/orders/{order_id}/accept")
def accept_order(
    order_id: uuid.UUID,
    user: QBUser = Depends(require_partner),
    db: Session = Depends(get_db),
):
    order = db.get(QBOrder, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")
    if order.status != "placed" or order.delivery_partner_id is not None:
        raise HTTPException(status_code=409, detail="Order has already been accepted by another partner.")

    order.delivery_partner_id = user.id
    order.status = "partner_assigned"

    # Generate unique unpredictable temporary communication identities
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=90)
    comm = QBCommSession(
        order_id=order.id,
        session_code=_unique_code(db, QBCommSession, "session_code", "SES"),
        customer_comm_id=_unique_code(db, QBCommSession, "customer_comm_id", "CUS"),
        delivery_comm_id=_unique_code(db, QBCommSession, "delivery_comm_id", "DLV"),
        customer_id=order.customer_id,
        delivery_partner_id=user.id,
        status="active",
        recording_enabled=False,
        transcription_enabled=False,
        translation_enabled=True,
        customer_consent=False,
        delivery_consent=False,
        expires_at=expires_at,
    )
    db.add(comm)
    db.commit()
    db.refresh(order)

    redis_client.setex(f"qb:comm:{comm.session_code}", 5400, "active")
    return {"order": _serialize_order(db, order)}


@router.patch("/partner/orders/{order_id}/status")
def update_order_status(
    order_id: uuid.UUID,
    payload: StatusUpdateRequest,
    user: QBUser = Depends(require_partner),
    db: Session = Depends(get_db),
):
    order = db.get(QBOrder, order_id)
    if not order or order.delivery_partner_id != user.id:
        raise HTTPException(status_code=404, detail="Assigned order not found.")

    expected_next = ALLOWED_PARTNER_TRANSITIONS.get(order.status)
    if expected_next != payload.status:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot move order from '{order.status}' to '{payload.status}'. Expected '{expected_next}'.",
        )

    order.status = payload.status

    if payload.status == "delivered":
        comm = db.scalar(select(QBCommSession).where(QBCommSession.order_id == order.id))
        if comm and comm.status == "active":
            comm.status = "expired"
            comm.closed_at = datetime.now(timezone.utc)
            redis_client.delete(f"qb:comm:{comm.session_code}")

        pp = db.scalar(select(DeliveryPartnerProfile).where(DeliveryPartnerProfile.user_id == user.id))
        if pp:
            pp.total_completed += 1
            pp.total_earnings_inr = Decimal(str(pp.total_earnings_inr)) + Decimal(str(order.delivery_payout_inr))

    db.commit()
    db.refresh(order)
    return {"order": _serialize_order(db, order)}


@router.get("/comm/sessions/{session_code}/token")
def get_call_token(
    session_code: str,
    user: QBUser = Depends(get_current_qb_user),
    db: Session = Depends(get_db),
):
    comm = db.scalar(select(QBCommSession).where(QBCommSession.session_code == session_code))
    if not comm:
        raise HTTPException(status_code=404, detail="Communication session not found.")
    if user.id not in (comm.customer_id, comm.delivery_partner_id):
        raise HTTPException(status_code=403, detail="You are not authorized for this order session.")
    if comm.status != "active" or comm.expires_at <= datetime.now(timezone.utc):
        comm.status = "expired"
        db.commit()
        raise HTTPException(status_code=410, detail="Communication session has expired.")

    my_comm_id = comm.customer_comm_id if user.id == comm.customer_id else comm.delivery_comm_id
    peer_comm_id = comm.delivery_comm_id if user.id == comm.customer_id else comm.customer_comm_id
    now = datetime.now(timezone.utc)
    exp = min(comm.expires_at, now + timedelta(minutes=30))

    token = jwt.encode(
        {
            "sub": str(user.id),
            "session_code": comm.session_code,
            "comm_id": my_comm_id,
            "role": user.role,
            "type": "qb_call",
            "iat": now,
            "exp": exp,
        },
        settings.jwt_secret_key,
        algorithm=settings.jwt_algorithm,
    )
    return {
        "call_token": token,
        "session_code": comm.session_code,
        "my_comm_id": my_comm_id,
        "peer_comm_id": peer_comm_id,
        "expires_at": exp.isoformat(),
    }


@router.patch("/comm/sessions/{session_code}/consent")
def update_comm_consent(
    session_code: str,
    payload: ConsentUpdateRequest,
    user: QBUser = Depends(get_current_qb_user),
    db: Session = Depends(get_db),
):
    comm = db.scalar(select(QBCommSession).where(QBCommSession.session_code == session_code))
    if not comm or user.id not in (comm.customer_id, comm.delivery_partner_id):
        raise HTTPException(status_code=404, detail="Communication session not found.")

    if user.id == comm.customer_id:
        comm.customer_consent = payload.consent_granted
    else:
        comm.delivery_consent = payload.consent_granted

    both_consented = comm.customer_consent and comm.delivery_consent
    if not both_consented:
        comm.recording_enabled = False
        comm.transcription_enabled = False
    else:
        if payload.recording_enabled is not None:
            comm.recording_enabled = payload.recording_enabled
        if payload.transcription_enabled is not None:
            comm.transcription_enabled = payload.transcription_enabled

    if payload.translation_enabled is not None:
        comm.translation_enabled = payload.translation_enabled

    db.commit()
    db.refresh(comm)
    return {
        "session_code": comm.session_code,
        "customer_consent": comm.customer_consent,
        "delivery_consent": comm.delivery_consent,
        "recording_enabled": comm.recording_enabled,
        "transcription_enabled": comm.transcription_enabled,
        "translation_enabled": comm.translation_enabled,
    }