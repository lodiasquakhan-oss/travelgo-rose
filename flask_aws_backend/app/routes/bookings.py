from datetime import datetime, timezone
import uuid
from flask import Blueprint, jsonify, request, session
from app.routes.auth import login_required
from app.services.dynamo_service import (
    cancel_booking_safely,
    create_booking,
    get_booking,
    list_user_bookings,
)
from app.services.sns_service import publish_booking_alert

bookings_bp = Blueprint("bookings", __name__)


@bookings_bp.get("/")
@login_required
def list_bookings():
    items = list_user_bookings(session["user_id"])
    return jsonify({"bookings": items})


@bookings_bp.get("/<booking_id>")
@login_required
def booking_detail(booking_id: str):
    item = get_booking(session["user_id"], booking_id)
    if not item:
        return jsonify({"error": "Booking not found."}), 404
    return jsonify({"booking": item})


@bookings_bp.post("/")
@login_required
def make_booking():
    data = request.get_json(silent=True) or {}
    category = str(data.get("category", "flight"))
    title = str(data.get("title", "")).strip()
    total_price = float(data.get("totalPrice", 0))
    if not title or total_price <= 0:
        return jsonify({"error": "Invalid booking payload."}), 400

    booking_id = f"TRV-{uuid.uuid4().hex[:6].upper()}"
    item = {
        "user_id": session["user_id"],
        "booking_id": booking_id,
        "category": category,
        "title": title,
        "total_price": str(total_price),
        "status": "CONFIRMED",
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    create_booking(item)
    publish_booking_alert(booking_id, category, "CONFIRMED")
    return jsonify({"booking": item}), 201


@bookings_bp.post("/<booking_id>/cancel")
@login_required
def cancel(booking_id: str):
    data = request.get_json(silent=True) or {}
    reason = str(data.get("reason", "Cancelled by traveler"))
    updated = cancel_booking_safely(session["user_id"], booking_id, reason)
    if not updated:
        return jsonify({"error": "Booking not found or already cancelled."}), 409
    publish_booking_alert(booking_id, updated.get("category", "travel"), "CANCELLED")
    return jsonify({"booking": updated})
