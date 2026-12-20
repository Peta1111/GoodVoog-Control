from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_env: str = "development"
    telegram_bot_token: str = ""
    secret_key: str = "development-only-change-this-secret"
    database_url: str = "postgresql+asyncpg://goodvoog:goodvoog@localhost:5432/goodvoog"
    cors_origins: str = "http://localhost:5173"

    @model_validator(mode="after")
    def validate_production_secrets(self):
        if self.app_env.lower() == "production":
            if len(self.secret_key) < 32 or self.secret_key == "development-only-change-this-secret":
                raise ValueError("SECRET_KEY must be a unique value of at least 32 characters in production")
        return self

    @property
    def async_database_url(self) -> str:
        if self.database_url.startswith("postgres://"):
            return self.database_url.replace("postgres://", "postgresql+asyncpg://", 1)
        if self.database_url.startswith("postgresql://"):
            return self.database_url.replace("postgresql://", "postgresql+asyncpg://", 1)
        return self.database_url


settings = Settings()
