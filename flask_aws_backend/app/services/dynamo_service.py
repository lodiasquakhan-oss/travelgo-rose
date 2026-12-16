import os
from datetime import datetime, timezone
import boto3
from boto3.dynamodb.conditions import Key
from botocore.exceptions import ClientError

REGION = os.environ.get("AWS_REGION", "us-east-1")
dynamodb = boto3.resource("dynamodb", region_name=REGION)


def users_table():
    return dynamodb.Table(os.environ.get("DYNAMODB_USERS_TABLE", "TravelGoUsers"))


def bookings_table():
    return dynamodb.Table(os.environ.get("DYNAMODB_BOOKINGS_TABLE", "TravelGoBookings"))


def create_user(user_id: str, name: str, email: str, password_hash: str) -> bool:
    try:
        users_table().put_item(
            Item={
                "email": email,
                "user_id": user_id,
                "name": name,
                "password_hash": password_hash,
                "created_at": datetime.now(timezone.utc).isoformat(),
            },
            ConditionExpression="attribute_not_exists(email)",
        )
        return True
    except ClientError as exc:
        if exc.response["Error"]["Code"] == "ConditionalCheckFailedException":
            return False
        raise


def get_user_by_email(email: str):
    resp = users_table().get_item(Key={"email": email})
    return resp.get("Item")


def create_booking(item: dict):
    bookings_table().put_item(Item=item)


def list_user_bookings(user_id: str):
    resp = bookings_table().query(
        KeyConditionExpression=Key("user_id").eq(user_id)
    )
    return resp.get("Items", [])


def get_booking(user_id: str, booking_id: str):
    resp = bookings_table().get_item(
        Key={"user_id": user_id, "booking_id": booking_id}
    )
    return resp.get("Item")


def cancel_booking_safely(user_id: str, booking_id: str, reason: str):
    try:
        resp = bookings_table().update_item(
            Key={"user_id": user_id, "booking_id": booking_id},
            UpdateExpression="SET #s = :cancelled, cancelled_at = :ts, cancellation_reason = :r",
            ConditionExpression="attribute_exists(booking_id) AND #s = :confirmed",
            ExpressionAttributeNames={"#s": "status"},
            ExpressionAttributeValues={
                ":cancelled": "CANCELLED",
                ":confirmed": "CONFIRMED",
                ":ts": datetime.now(timezone.utc).isoformat(),
                ":r": reason[:200],
            },
            ReturnValues="ALL_NEW",
        )
        return resp.get("Attributes")
    except ClientError as exc:
        if exc.response["Error"]["Code"] == "ConditionalCheckFailedException":
            return None
        raise
