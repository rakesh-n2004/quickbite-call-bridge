import os
import re

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.qb_deps import get_current_qb_user
from app.models.qb_orders import QBAiSummary, QBCommSession
from app.models.quickbite import QBUser

router = APIRouter(tags=["QuickBite AI & WebRTC Config"])

# Small transparent dev dictionary for common delivery phrases (clearly labeled dev_adapter).
# In production, plug in a real translation API / model via environment variables.
DEV_PHRASE_MAP: dict[str, dict[str, str]] = {
    "hi": {
        "leave at the security gate": "सुरक्षा गेट पर छोड़ दें",
        "please leave at gate": "कृपया गेट पर छोड़ दें",
        "i am near the gate": "मैं गेट के पास हूँ",
        "please come down": "कृपया नीचे आ जाइए",
        "call me when you reach": "पहुंचने पर मुझे कॉल करें",
        "do not ring the bell": "घंटी मत बजाना",
    },
    "kn": {
        "leave at the security gate": "ದಯವಿಟ್ಟು ಸೆಕ್ಯೂರಿಟಿ ಗೇಟ್‌ನಲ್ಲಿ ಇಡಿ",
        "please leave at gate": "ದಯವಿಟ್ಟು ಗೇಟ್‌ನಲ್ಲಿ ಇಡಿ",
        "i am near the gate": "ನಾನು ಗೇಟ್ ಹತ್ತಿರ ಇದ್ದೇನೆ",
        "please come down": "ದಯವಿಟ್ಟು ಕೆಳಗೆ ಬನ್ನಿ",
        "call me when you reach": "ತಲುಪಿದಾಗ ನನಗೆ ಕರೆ ಮಾಡಿ",
        "do not ring the bell": "ಬೆಲ್ ಬಾರಿಸಬೇಡಿ",
    },
    "ta": {
        "leave at the security gate": "பாதுகாப்பு வாயிலில் வைத்து விடுங்கள்",
        "i am near the gate": "நான் வாயிலுக்கு அருகில் இருக்கிறேன்",
        "please come down": "தயவுசெய்து கீழே வாருங்கள்",
    },
    "te": {
        "leave at the security gate": "దయచేసి సెక్యూరిటీ గేట్ వద్ద ఉంచండి",
        "i am near the gate": "నేను గేట్ దగ్గర ఉన్నాను",
        "please come down": "దయచేసి కిందికి రండి",
    },
    "ml": {
        "leave at the security gate": "ദയവായി സെക്യൂരിറ്റി ഗേറ്റിൽ വയ്ക്കുക",
        "i am near the gate": "ഞാൻ ഗേറ്റിന് അടുത്താണ്",
        "please come down": "ദയവായി താഴേക്ക് വരൂ",
    },
    "en": {
        "gate": "Please leave it at the security gate.",
    },
}


class TranslateRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=1000)
    source_lang: str = Field(default="en", min_length=2, max_length=8)
    target_lang: str = Field(default="hi", min_length=2, max_length=8)


class SummarizeRequest(BaseModel):
    session_code: str = Field(..., min_length=4, max_length=40)
    transcript_lines: list[str] = Field(..., min_length=1)


@router.get("/comm/ice-config")
def get_ice_config(_user: QBUser = Depends(get_current_qb_user)):
    ice_servers: list[dict] = [
        {"urls": "stun:stun.l.google.com:19302"},
        {"urls": "stun:stun1.l.google.com:19302"},
    ]
    turn_url = os.getenv("TURN_URL", "").strip()
    turn_user = os.getenv("TURN_USERNAME", "").strip()
    turn_pass = os.getenv("TURN_PASSWORD", "").strip()
    if turn_url:
        entry: dict = {"urls": turn_url}
        if turn_user:
            entry["username"] = turn_user
        if turn_pass:
            entry["credential"] = turn_pass
        ice_servers.append(entry)

    return {
        "ice_servers": ice_servers,
        "turn_configured": bool(turn_url),
    }


@router.post("/ai/translate")
def translate_text(
    payload: TranslateRequest,
    _user: QBUser = Depends(get_current_qb_user),
):
    src = payload.source_lang.lower()
    tgt = payload.target_lang.lower()
    text = payload.text.strip()

    if src == tgt:
        return {
            "original_text": text,
            "translated_text": text,
            "source_lang": src,
            "target_lang": tgt,
            "provider_mode": "passthrough_same_language",
        }

    # Development adapter (clearly labeled until external translation key/model is configured)
    lowered = text.lower()
    target_map = DEV_PHRASE_MAP.get(tgt, {})
    for phrase, translated in target_map.items():
        if phrase in lowered:
            return {
                "original_text": text,
                "translated_text": translated,
                "source_lang": src,
                "target_lang": tgt,
                "provider_mode": "dev_adapter",
                "note": "Matched common delivery phrase via dev adapter. Configure a live translation API/model for full free-form speech translation.",
            }

    return {
        "original_text": text,
        "translated_text": f"[{tgt.upper()} dev_adapter] {text}",
        "source_lang": src,
        "target_lang": tgt,
        "provider_mode": "dev_adapter",
        "note": "No external translation API key configured yet; showing labeled dev adapter output.",
    }


@router.post("/ai/summarize", status_code=status.HTTP_201_CREATED)
def summarize_call(
    payload: SummarizeRequest,
    user: QBUser = Depends(get_current_qb_user),
    db: Session = Depends(get_db),
):
    comm = db.scalar(select(QBCommSession).where(QBCommSession.session_code == payload.session_code))
    if not comm or user.id not in (comm.customer_id, comm.delivery_partner_id):
        raise HTTPException(status_code=404, detail="Communication session not found.")

    if not (comm.customer_consent and comm.delivery_consent):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Both customer and delivery partner must grant consent before generating a transcript summary.",
        )

    cleaned_lines = [line.strip() for line in payload.transcript_lines if line.strip()]
    joined = "\n".join(cleaned_lines)

    instructions: list[str] = []
    requests: list[str] = []
    issues: list[str] = []

    for line in cleaned_lines:
        low = line.lower()
        if any(k in low for k in ("gate", "security", "watchman", "reception", "door", "bell", "leave")):
            instructions.append(line)
        if any(k in low for k in ("please", "can you", "need", "call me", "wait", "bring")):
            requests.append(line)
        if any(k in low for k in ("wrong", "address", "lost", "delay", "late", "problem", "unavailable", "not found", "missing")):
            issues.append(line)

    summary_parts = [f"Processed {len(cleaned_lines)} consented conversation line(s)."]
    if instructions:
        summary_parts.append(f"Detected {len(instructions)} delivery instruction(s).")
    if issues:
        summary_parts.append(f"Flagged {len(issues)} potential delivery issue(s).")
    if not instructions and not issues:
        snippet = re.sub(r"\s+", " ", joined)[:180]
        summary_parts.append(f"Preview: {snippet}")

    record = QBAiSummary(
        session_id=comm.id,
        transcript_text=joined,
        summary_text=" ".join(summary_parts),
        delivery_instructions=instructions,
        customer_requests=requests,
        issues_identified=issues,
        provider_mode="dev_adapter_rule_extractor",
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    return {
        "id": str(record.id),
        "session_code": comm.session_code,
        "summary_text": record.summary_text,
        "delivery_instructions": record.delivery_instructions,
        "customer_requests": record.customer_requests,
        "issues_identified": record.issues_identified,
        "provider_mode": record.provider_mode,
        "created_at": record.created_at.isoformat(),
    }