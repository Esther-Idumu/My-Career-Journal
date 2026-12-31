import re
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, SecretStr, field_validator


class Credentials(BaseModel):
    model_config = ConfigDict(extra="forbid", hide_input_in_errors=True)
    email: str = Field(max_length=254, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: SecretStr = Field(min_length=8, max_length=256)

    @field_validator("password")
    @classmethod
    def valid_unicode(cls, value):
        # Reject unpaired surrogates before the password is encoded for hashing.
        value.get_secret_value().encode("utf-8")
        return value

    @field_validator("email")
    @classmethod
    def normalize(cls, value):
        value = value.casefold()
        if len(value) > 254 or re.search(r"[\x00-\x1f\x7f]", value):
            raise ValueError("Invalid email")
        return value


class Registration(Credentials):
    @field_validator("email")
    @classmethod
    def valid_address(cls, value):
        local, domain = value.split("@")
        if (
            len(local) > 64
            or local.startswith(".")
            or local.endswith(".")
            or ".." in local
            or not re.fullmatch(r"[a-z0-9.!#$%&'*+/=?^_\x60{|}~-]+", local)
            or any(
                not re.fullmatch(r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?", part)
                for part in domain.split(".")
            )
        ):
            raise ValueError("Invalid email")
        return value

    @field_validator("password")
    @classmethod
    def nonblank(cls, value):
        if not value.get_secret_value().strip():
            raise ValueError("Password cannot be blank")
        return value


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    email: str
