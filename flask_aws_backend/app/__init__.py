from flask import Flask
from flask_wtf.csrf import CSRFProtect
from config import Config

csrf = CSRFProtect()


def create_app() -> Flask:
    app = Flask(__name__)
    app.config.from_object(Config)
    csrf.init_app(app)

    from app.routes.auth import auth_bp
    from app.routes.bookings import bookings_bp

    app.register_blueprint(auth_bp, url_prefix="/api/auth")
    app.register_blueprint(bookings_bp, url_prefix="/api/bookings")

    @app.get("/api/health")
    def health():
        return {"ok": True, "backend": "flask-aws", "region": app.config["AWS_REGION"]}

    return app
