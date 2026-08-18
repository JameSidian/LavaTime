from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "sqlite:///./loadpath.db"
    current_user_id: str = "u-james"
    org_id: str = "org-sidian"
    openai_api_key: str = ""
    timesheet_path: str = r"C:\Users\shine\OneDrive\Desktop\LocalAgentTest\Timesheet.xlsx"


settings = Settings()
