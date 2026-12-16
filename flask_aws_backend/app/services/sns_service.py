import os
import boto3

sns_client = boto3.client("sns", region_name=os.environ.get("AWS_REGION", "us-east-1"))


def publish_booking_alert(booking_id: str, category: str, status: str) -> None:
    topic_arn = os.environ.get("SNS_TOPIC_ARN", "")
    if not topic_arn:
        return
    # Never include sensitive customer PII or credentials in SNS alerts
    sns_client.publish(
        TopicArn=topic_arn,
        Subject=f"TravelGo Rose — Booking {status} ({booking_id})",
        Message=(
            f"Booking Reference: {booking_id}\n"
            f"Category: {category.title()}\n"
            f"Status: {status}\n"
            "Sign in to My Bookings to view your itinerary."
        ),
    )
