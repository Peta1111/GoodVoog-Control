from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    app_env: str = "development"
    telegram_bot_token: str = ""
    secret_key: str = "development-only-change-this-secret"
    database_url: str = "postgresql+asyncpg://goodvoog:goodvoog@localhost:5432/goodvoog"
    cors_origins: str = "http://localhost:5173"

settings = Settings()
