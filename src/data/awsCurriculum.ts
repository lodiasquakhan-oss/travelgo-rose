export interface AwsPhase {
  id: number;
  title: string;
  deliverable: string;
  summary: string;
  concepts: string[];
  tasks: string[];
  commands: string;
  codeTitle: string;
  codeSnippet: string;
}

export const AWS_SERVICES = [
  {
    index: '01',
    name: 'Amazon EC2',
    role: 'Application & Web Hosting',
    explanation:
      'Runs the Linux virtual server hosting your Python Flask app behind Gunicorn and Nginx. Security Groups act as a virtual firewall allowing HTTP/HTTPS traffic from travelers and SSH only from your IP.',
    freeTierNote:
      'AWS Free Tier offers eligible new accounts 750 hours/month of t2.micro or t3.micro (depending on region) for 12 months. Always stop or terminate instances when not practicing.',
  },
  {
    index: '02',
    name: 'Amazon DynamoDB',
    role: 'NoSQL Database for Users & Bookings',
    explanation:
      'Stores user accounts and travel bookings with single-digit millisecond latency. Uses Partition Keys (PK) and Sort Keys (SK) plus Conditional Writes so duplicate cancellations cannot corrupt booking state.',
    freeTierNote:
      'Always-free tier includes 25 GB of storage and 25 provisioned WCU/RCU per month. On-demand capacity is also pennies for low student traffic.',
  },
  {
    index: '03',
    name: 'Amazon SNS',
    role: 'Booking & Cancellation Notifications',
    explanation:
      'Publishes confirmation and cancellation events to an SNS Topic. Email subscribers receive instant alerts without coupling your Flask routes directly to an SMTP mail server.',
    freeTierNote:
      'First 1,000 email notifications per month are free under the AWS SNS Free Tier; avoid sending sensitive customer PII in payloads.',
  },
  {
    index: '04',
    name: 'AWS IAM',
    role: 'Least-Privilege Access & Instance Profile',
    explanation:
      'Attaches an IAM Role to the EC2 instance so Boto3 fetches short-lived temporary credentials automatically. Eliminates hardcoded AWS access keys in code or GitHub.',
    freeTierNote:
      'AWS IAM is completely free to use. Never use root account credentials for application code or daily console operations.',
  },
];

export const AWS_PHASES: AwsPhase[] = [
  {
    id: 1,
    title: 'Phase 1: Foundation & Local Environment',
    deliverable: 'Development environment ready with Python venv and Git',
    summary:
      'Understand the 4-tier request flow, install Python 3, VS Code, and Git, and isolate dependencies inside a virtual environment.',
    concepts: [
      'Client-server HTTP cycle (Browser -> Web Server -> Flask -> Database)',
      'Why virtual environments prevent Python package conflicts',
      'Git commits and .gitignore rules to protect .env secrets',
    ],
    tasks: [
      'Install Python 3.11+, Git, and VS Code',
      'Create project directory travelgo-aws and initialize Git',
      'Create and activate python -m venv .venv and install Flask + Boto3',
    ],
    commands: `mkdir travelgo-aws && cd travelgo-aws
python3 -m venv .venv
source .venv/bin/activate
pip install flask boto3 python-dotenv werkzeug gunicorn`,
    codeTitle: 'requirements.txt & .gitignore',
    codeSnippet: `# requirements.txt
Flask==3.1.0
boto3==1.36.0
python-dotenv==1.0.1
gunicorn==23.0.0

# .gitignore
.venv/
.env
__pycache__/
*.pyc`,
  },
  {
    id: 2,
    title: 'Phase 2: Modular Flask Website',
    deliverable: 'Functional local pink-themed Flask frontend & routes',
    summary:
      'Structure Flask cleanly using Blueprints, Jinja2 templates, Bootstrap 5 pink theme overrides, and separate search routes for buses, trains, flights, and hotels.',
    concepts: [
      'Flask Blueprints for modular route separation',
      'Jinja2 template inheritance (base.html -> child pages)',
      'Server-side validation vs client-side HTML5 validation',
    ],
    tasks: [
      'Create app/__init__.py factory and config.py',
      'Build blueprints for auth, search, and bookings',
      'Create responsive pink-themed templates and static CSS',
    ],
    commands: `export FLASK_APP=run.py
export FLASK_ENV=development
flask run --port 5000`,
    codeTitle: 'app/__init__.py (Modular Flask Factory)',
    codeSnippet: `from flask import Flask
from config import Config

def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    from app.routes.main import main_bp
    from app.routes.auth import auth_bp
    from app.routes.bookings import bookings_bp

    app.register_blueprint(main_bp)
    app.register_blueprint(auth_bp, url_prefix="/auth")
    app.register_blueprint(bookings_bp, url_prefix="/bookings")
    return app`,
  },
  {
    id: 3,
    title: 'Phase 3: Authentication & DynamoDB Modeling',
    deliverable: 'Users & Bookings DynamoDB tables connected via Boto3',
    summary:
      'Design DynamoDB tables with Partition/Sort keys, hash passwords with Werkzeug PBKDF2/scrypt, and enforce session protection.',
    concepts: [
      'Partition Key (PK) + Sort Key (SK) single-table or two-table access patterns',
      'Why plaintext passwords are never stored (salted cryptographic hashing)',
      'Protecting routes with login_required decorators',
    ],
    tasks: [
      'Create TravelGoUsers (PK: email) and TravelGoBookings (PK: user_id, SK: booking_id)',
      'Implement register and login with generate_password_hash / check_password_hash',
      'Enforce session ownership checks on every booking lookup',
    ],
    commands: `aws dynamodb create-table \\
  --table-name TravelGoBookings \\
  --attribute-definitions AttributeName=user_id,AttributeType=S AttributeName=booking_id,AttributeType=S \\
  --key-schema AttributeName=user_id,KeyType=HASH AttributeName=booking_id,KeyType=RANGE \\
  --billing-mode PAY_PER_REQUEST`,
    codeTitle: 'app/services/dynamo_service.py',
    codeSnippet: `import boto3
from boto3.dynamodb.conditions import Key

dynamodb = boto3.resource("dynamodb", region_name="us-east-1")
bookings_table = dynamodb.Table("TravelGoBookings")

def get_user_bookings(user_id: str):
    resp = bookings_table.query(
        KeyConditionExpression=Key("user_id").eq(user_id)
    )
    return resp.get("Items", [])`,
  },
  {
    id: 4,
    title: 'Phase 4: Travel Search & Conditional Cancellations',
    deliverable: 'End-to-end 4-category search, booking, and safe cancellation',
    summary:
      'Implement simulated search for buses, trains, flights, and hotels, generate unique booking IDs, and use DynamoDB ConditionExpressions to block duplicate cancellations.',
    concepts: [
      'Conditional writes in DynamoDB (ConditionExpression)',
      'Preventing Insecure Direct Object References (IDOR)',
      'Distinguishing simulated demonstration inventory from live GDS APIs',
    ],
    tasks: [
      'Load structured travel dataset for all 4 categories',
      'Generate UUID/TRV booking IDs with status CONFIRMED',
      'Cancel bookings safely using attribute_exists & status = CONFIRMED',
    ],
    commands: `pytest tests/test_bookings.py -v`,
    codeTitle: 'Conditional Cancellation with Boto3',
    codeSnippet: `def cancel_booking_safely(user_id: str, booking_id: str):
    return bookings_table.update_item(
        Key={"user_id": user_id, "booking_id": booking_id},
        UpdateExpression="SET #s = :cancelled, cancelled_at = :ts",
        ConditionExpression="attribute_exists(booking_id) AND #s = :confirmed",
        ExpressionAttributeNames={"#s": "status"},
        ExpressionAttributeValues={
            ":cancelled": "CANCELLED",
            ":confirmed": "CONFIRMED",
            ":ts": datetime.utcnow().isoformat(),
        },
        ReturnValues="ALL_NEW",
    )`,
  },
  {
    id: 5,
    title: 'Phase 5: Amazon SNS Email Notifications',
    deliverable: 'Working SNS topic with confirmation & cancellation emails',
    summary:
      'Create an SNS Standard Topic, confirm an email subscription, and publish sanitized booking summaries without leaking customer PII.',
    concepts: [
      'Publish/Subscribe messaging decouples web requests from notification delivery',
      'Subscription confirmation handshake in AWS SNS',
      'Minimizing PII in notification payloads',
    ],
    tasks: [
      'Create SNS topic travelgo-booking-alerts in AWS Console or CLI',
      'Subscribe email endpoint and click Confirm Subscription',
      'Call sns_client.publish() on booking confirmation and cancellation',
    ],
    commands: `aws sns create-topic --name travelgo-booking-alerts
aws sns subscribe --topic-arn <TOPIC_ARN> --protocol email --notification-endpoint you@example.com`,
    codeTitle: 'app/services/sns_service.py',
    codeSnippet: `import boto3, os

sns = boto3.client("sns", region_name=os.getenv("AWS_REGION", "us-east-1"))

def send_booking_alert(booking_id: str, category: str, status: str):
    sns.publish(
        TopicArn=os.environ["SNS_TOPIC_ARN"],
        Subject=f"TravelGo Rose — Booking {status} ({booking_id})",
        Message=(
            f"Reference: {booking_id}\\n"
            f"Category: {category.title()}\\n"
            f"Status: {status}\\n"
            "Visit My Bookings to review details."
        ),
    )`,
  },
  {
    id: 6,
    title: 'Phase 6: AWS IAM & Application Hardening',
    deliverable: 'Least-privilege EC2 IAM Role + CSRF & session security',
    summary:
      'Replace static credentials with an EC2 Instance Profile, scope IAM policy strictly to your two DynamoDB tables and one SNS topic, and harden Flask cookies.',
    concepts: [
      'IAM Users vs IAM Roles vs IAM Policies',
      'Instance Metadata Service (IMDSv2) delivering temporary credentials to Boto3',
      'Secure, HttpOnly, SameSite session cookies & CSRF tokens',
    ],
    tasks: [
      'Create IAM policy granting only required DynamoDB & SNS actions',
      'Create EC2 IAM role and attach instance profile',
      'Enable Flask-WTF CSRF protection and secure cookie flags',
    ],
    commands: `aws iam create-role --role-name TravelGoEC2Role --assume-role-policy-document file://ec2-trust.json`,
    codeTitle: 'Least-Privilege IAM Policy JSON',
    codeSnippet: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:UpdateItem", "dynamodb:Query"],
      "Resource": [
        "arn:aws:dynamodb:us-east-1:ACCOUNT_ID:table/TravelGoUsers",
        "arn:aws:dynamodb:us-east-1:ACCOUNT_ID:table/TravelGoBookings"
      ]
    },
    {
      "Effect": "Allow",
      "Action": ["sns:Publish"],
      "Resource": "arn:aws:sns:us-east-1:ACCOUNT_ID:travelgo-booking-alerts"
    }
  ]
}`,
  },
  {
    id: 7,
    title: 'Phase 7: Amazon EC2 Production Deployment',
    deliverable: 'Live Flask app served by Gunicorn + Nginx on EC2',
    summary:
      'Launch a Free-Tier-eligible Amazon Linux / Ubuntu EC2 instance, lock down SSH to your IP, configure Gunicorn systemd service, and reverse-proxy via Nginx.',
    concepts: [
      'Why Flask’s built-in dev server should never face public internet traffic',
      'Gunicorn WSGI workers + Nginx reverse proxy architecture',
      'Systemd service auto-restart on crash or reboot',
    ],
    tasks: [
      'Launch EC2 instance with TravelGoEC2Role attached',
      'Configure Security Group: TCP 80/443 (0.0.0.0/0), TCP 22 (My IP only)',
      'Install Nginx, configure systemd unit, and verify public URL',
    ],
    commands: `sudo apt update && sudo apt install -y python3-venv nginx git
sudo systemctl enable --now travelgo
sudo systemctl restart nginx`,
    codeTitle: '/etc/nginx/sites-available/travelgo',
    codeSnippet: `server {
    listen 80;
    server_name _;

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}`,
  },
  {
    id: 8,
    title: 'Phase 8: Testing, Cost Alerts & Portfolio Docs',
    deliverable: 'Verified test suite, AWS Budgets alert, and README',
    summary:
      'Run end-to-end auth/booking/IDOR tests, set up an AWS Budgets $1 zero-spend alert, document cleanup steps, and prepare interview talking points.',
    concepts: [
      'Verification checklist: IDOR test, duplicate cancel test, SNS test',
      'CloudWatch billing alarms & AWS Budgets cost guardrails',
      'Explaining CAP theorem, DynamoDB keys, and IAM roles in interviews',
    ],
    tasks: [
      'Verify unauthorized user gets 403 when requesting another user’s booking ID',
      'Create $1 AWS Budget alert in Billing & Cost Management',
      'Write README with architecture diagram and resource teardown commands',
    ],
    commands: `# Teardown cleanup when finished practicing to avoid charges:
aws ec2 terminate-instances --instance-ids <INSTANCE_ID>
aws dynamodb delete-table --table-name TravelGoBookings
aws sns delete-topic --topic-arn <TOPIC_ARN>`,
    codeTitle: 'Daily 2.5-Hour Study Block Template',
    codeSnippet: `00:00 – 00:30  Learn Concepts (EC2 / DynamoDB / IAM / HTTP flow)
00:30 – 02:00  Practical Implementation (Write & wire Flask + Boto3 code)
02:00 – 02:30  Testing & Debugging (Verify APIs, logs, DynamoDB items)
02:30 – 02:45  Revision & Notes (Document errors fixed + interview summary)`,
  },
];
