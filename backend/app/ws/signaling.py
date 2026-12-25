import uuid
from datetime import datetime, timezone
from typing import Any

import jwt
from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect
from sqlalchemy import select

from app.core.config import settings
from app.core.database import SessionLocal
from app.core.security import decode_access_token
from app.models.qb_orders import QBCallEvent, QBCommSession
from app.models.quickbite import QBUser

router = APIRouter()


class SignalingManager:
    def __init__(self) -> None:
        # session_code -> { user_id_str: WebSocket }
        self.rooms: dict[str, dict[str, WebSocket]] = {}
        # user_id_str -> set of inbox WebSockets
        self.inboxes: dict[str, set[WebSocket]] = {}

    async def join_room(self, session_code: str, user_id: str, ws: WebSocket) -> None:
        await ws.accept()
        room = self.rooms.setdefault(session_code, {})
        room[user_id] = ws

    def leave_room(self, session_code: str, user_id: str) -> None:
        room = self.rooms.get(session_code)
        if not room:
            return
        room.pop(user_id, None)
        if not room:
            self.rooms.pop(session_code, None)

    async def relay_to_peer(self, session_code: str, sender_id: str, message: dict[str, Any]) -> bool:
        room = self.rooms.get(session_code, {})
        sent = False
        for uid, peer_ws in list(room.items()):
            if uid != sender_id:
                try:
                    await peer_ws.send_json(message)
                    sent = True
                except Exception:
                    room.pop(uid, None)
        return sent

    async def join_inbox(self, user_id: str, ws: WebSocket) -> None:
        await ws.accept()
        self.inboxes.setdefault(user_id, set()).add(ws)

    def leave_inbox(self, user_id: str, ws: WebSocket) -> None:
        sockets = self.inboxes.get(user_id)
        if not sockets:
            return
        sockets.discard(ws)
        if not sockets:
            self.inboxes.pop(user_id, None)

    async def notify_user(self, user_id: str, message: dict[str, Any]) -> None:
        sockets = self.inboxes.get(user_id)
        if not sockets:
            return
        dead: list[WebSocket] = []
        for ws in list(sockets):
            try:
                await ws.send_json(message)
            except Exception:
                dead.append(ws)
        for ws in dead:
            sockets.discard(ws)


manager = SignalingManager()


def _log_call_event(
    session_id: uuid.UUID,
    actor_user_id: uuid.UUID,
    event_type: str,
    duration_sec: int | None = None,
    meta: dict[str, Any] | None = None,
) -> None:
    with SessionLocal() as db:
        db.add(
            QBCallEvent(
                session_id=session_id,
                actor_user_id=actor_user_id,
                event_type=event_type,
                duration_sec=duration_sec,
                meta=meta,
            )
        )
        db.commit()


@router.websocket("/ws/inbox")
async def user_inbox(websocket: WebSocket, token: str = Query(...)):
    try:
        payload = decode_access_token(token)
        user_id = str(uuid.UUID(payload["sub"]))
    except (jwt.PyJWTError, KeyError, ValueError):
        await websocket.close(code=4401)
        return

    await manager.join_inbox(user_id, websocket)
    try:
        while True:
            # Keep-alive ping/pong
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.leave_inbox(user_id, websocket)


@router.websocket("/ws/signaling/{session_code}")
async def call_signaling(websocket: WebSocket, session_code: str, token: str = Query(...)):
    # 1. Verify short-lived call participant token
    try:
        payload = jwt.decode(
            token,
            settings.jwt_secret_key,
            algorithms=[settings.jwt_algorithm],
        )
        if payload.get("type") != "qb_call" or payload.get("session_code") != session_code:
            await websocket.close(code=4403)
            return
        user_id = uuid.UUID(payload["sub"])
        comm_id = str(payload["comm_id"])
        role = str(payload["role"])
    except (jwt.PyJWTError, KeyError, ValueError):
        await websocket.close(code=4401)
        return

    # 2. Validate active PostgreSQL session & participant authorization
    with SessionLocal() as db:
        comm = db.scalar(select(QBCommSession).where(QBCommSession.session_code == session_code))
        if not comm or user_id not in (comm.customer_id, comm.delivery_partner_id):
            await websocket.close(code=4403)
            return
        if comm.status != "active" or comm.expires_at <= datetime.now(timezone.utc):
            comm.status = "expired"
            db.commit()
            await websocket.close(code=4410)
            return

        comm_db_id = comm.id
        peer_user_id = str(comm.delivery_partner_id if user_id == comm.customer_id else comm.customer_id)
        sender_user = db.get(QBUser, user_id)
        sender_name = sender_user.full_name if sender_user else "Participant"
        sender_lang = sender_user.preferred_language if sender_user else "en"

    user_id_str = str(user_id)
    await manager.join_room(session_code, user_id_str, websocket)

    # Notify peer that this participant joined the signaling room
    await manager.relay_to_peer(
        session_code,
        user_id_str,
        {"type": "peer.ready", "comm_id": comm_id, "role": role, "name": sender_name},
    )

    try:
        while True:
            data = await websocket.receive_json()
            msg_type = data.get("type")

            if msg_type == "call.initiate":
                _log_call_event(comm_db_id, user_id, "initiated", meta={"comm_id": comm_id})
                alert = {
                    "type": "call.incoming",
                    "session_code": session_code,
                    "from_comm_id": comm_id,
                    "from_name": sender_name,
                    "from_role": role,
                    "from_lang": sender_lang,
                }
                await manager.relay_to_peer(session_code, user_id_str, alert)
                await manager.notify_user(peer_user_id, alert)

            elif msg_type == "call.accept":
                _log_call_event(comm_db_id, user_id, "accepted", meta={"comm_id": comm_id})
                await manager.relay_to_peer(
                    session_code,
                    user_id_str,
                    {"type": "call.accepted", "session_code": session_code, "from_comm_id": comm_id},
                )

            elif msg_type == "call.reject":
                _log_call_event(comm_db_id, user_id, "rejected", meta={"comm_id": comm_id})
                reject_msg = {"type": "call.rejected", "session_code": session_code, "from_comm_id": comm_id}
                await manager.relay_to_peer(session_code, user_id_str, reject_msg)
                await manager.notify_user(peer_user_id, reject_msg)

            elif msg_type == "call.end":
                duration = data.get("duration_sec")
                _log_call_event(
                    comm_db_id,
                    user_id,
                    "ended",
                    duration_sec=int(duration) if isinstance(duration, (int, float)) else None,
                )
                end_msg = {"type": "call.ended", "session_code": session_code, "from_comm_id": comm_id}
                await manager.relay_to_peer(session_code, user_id_str, end_msg)
                await manager.notify_user(peer_user_id, end_msg)

            elif msg_type in ("webrtc.offer", "webrtc.answer", "webrtc.ice_candidate", "ai.caption"):
                await manager.relay_to_peer(
                    session_code,
                    user_id_str,
                    {**data, "from_comm_id": comm_id, "from_name": sender_name, "from_lang": sender_lang},
                )
    except WebSocketDisconnect:
        manager.leave_room(session_code, user_id_str)
        await manager.relay_to_peer(
            session_code,
            user_id_str,
            {"type": "peer.left", "comm_id": comm_id},
        )