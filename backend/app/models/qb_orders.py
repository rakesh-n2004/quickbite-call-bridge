import uuid
from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    JSON,
    Numeric,
    String,
    Text,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Restaurant(Base):
    __tablename__ = "qb_restaurants"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    cuisine: Mapped[str] = mapped_column(String(160), nullable=False)
    rating: Mapped[float] = mapped_column(Numeric(2, 1), default=4.3, nullable=False)
    delivery_time_mins: Mapped[int] = mapped_column(Integer, default=20, nullable=False)
    area: Mapped[str] = mapped_column(String(100), nullable=False)
    offer_text: Mapped[str | None] = mapped_column(String(120), nullable=True)
    is_veg_only: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    image_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    is_open: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    menu_items: Mapped[list["MenuItem"]] = relationship(
        back_populates="restaurant", cascade="all, delete-orphan"
    )


class MenuItem(Base):
    __tablename__ = "qb_menu_items"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    restaurant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("qb_restaurants.id", ondelete="CASCADE"), index=True, nullable=False
    )
    name: Mapped[str] = mapped_column(String(140), nullable=False)
    description: Mapped[str] = mapped_column(String(300), default="", nullable=False)
    category: Mapped[str] = mapped_column(String(60), nullable=False)
    price_inr: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    is_veg: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_available: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_recommended: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    restaurant: Mapped["Restaurant"] = relationship(back_populates="menu_items")


class QBOrder(Base):
    __tablename__ = "qb_orders"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    order_code: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False)
    customer_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("qb_users.id", ondelete="RESTRICT"), index=True, nullable=False
    )
    delivery_partner_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("qb_users.id", ondelete="SET NULL"), index=True, nullable=True
    )
    restaurant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("qb_restaurants.id", ondelete="RESTRICT"), nullable=False
    )
    delivery_address: Mapped[str] = mapped_column(String(350), nullable=False)
    delivery_note: Mapped[str] = mapped_column(String(250), default="", nullable=False)
    payment_method: Mapped[str] = mapped_column(String(30), default="simulated_upi", nullable=False)
    payment_status: Mapped[str] = mapped_column(String(30), default="simulated_paid", nullable=False)
    # placed | partner_assigned | reached_restaurant | picked_up | on_the_way | reached_customer | delivered | cancelled
    status: Mapped[str] = mapped_column(String(32), default="placed", index=True, nullable=False)

    item_total_inr: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    tax_inr: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    delivery_fee_inr: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    total_inr: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    delivery_payout_inr: Mapped[float] = mapped_column(Numeric(10, 2), default=35.00, nullable=False)
    distance_km: Mapped[float] = mapped_column(Numeric(5, 2), default=2.4, nullable=False)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    items: Mapped[list["QBOrderItem"]] = relationship(
        back_populates="order", cascade="all, delete-orphan"
    )
    comm_session: Mapped["QBCommSession | None"] = relationship(
        back_populates="order", uselist=False, cascade="all, delete-orphan"
    )


class QBOrderItem(Base):
    __tablename__ = "qb_order_items"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    order_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("qb_orders.id", ondelete="CASCADE"), index=True, nullable=False
    )
    menu_item_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("qb_menu_items.id", ondelete="SET NULL"), nullable=True
    )
    item_name: Mapped[str] = mapped_column(String(140), nullable=False)
    unit_price_inr: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)

    order: Mapped["QBOrder"] = relationship(back_populates="items")


class QBCommSession(Base):
    __tablename__ = "qb_comm_sessions"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    order_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("qb_orders.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    session_code: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False)
    customer_comm_id: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False)
    delivery_comm_id: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False)
    customer_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("qb_users.id", ondelete="CASCADE"), nullable=False
    )
    delivery_partner_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("qb_users.id", ondelete="CASCADE"), nullable=False
    )
    status: Mapped[str] = mapped_column(String(24), default="active", nullable=False)  # active | expired | closed

    # Privacy-first defaults: OFF until participants explicitly consent
    recording_enabled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    transcription_enabled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    translation_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    customer_consent: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    delivery_consent: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    closed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    order: Mapped["QBOrder"] = relationship(back_populates="comm_session")


class QBCallEvent(Base):
    __tablename__ = "qb_call_events"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    session_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("qb_comm_sessions.id", ondelete="CASCADE"), index=True, nullable=False
    )
    actor_user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("qb_users.id", ondelete="SET NULL"), nullable=True
    )
    event_type: Mapped[str] = mapped_column(String(40), nullable=False)  # initiated|accepted|rejected|ended|ai_note
    duration_sec: Mapped[int | None] = mapped_column(Integer, nullable=True)
    meta: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class QBAiSummary(Base):
    __tablename__ = "qb_ai_summaries"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    session_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("qb_comm_sessions.id", ondelete="CASCADE"), index=True, nullable=False
    )
    transcript_text: Mapped[str] = mapped_column(Text, default="", nullable=False)
    summary_text: Mapped[str] = mapped_column(Text, default="", nullable=False)
    delivery_instructions: Mapped[list[str] | None] = mapped_column(JSON, nullable=True)
    customer_requests: Mapped[list[str] | None] = mapped_column(JSON, nullable=True)
    issues_identified: Mapped[list[str] | None] = mapped_column(JSON, nullable=True)
    provider_mode: Mapped[str] = mapped_column(String(40), default="dev_adapter", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)