from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List, Any


# ---------- Auth ----------
class LoginIn(BaseModel):
    email: EmailStr
    password: str


class ChangePasswordIn(BaseModel):
    current_password: str
    new_password: str = Field(min_length=6)


class SetPinIn(BaseModel):
    pin: str = Field(min_length=6, max_length=6)


class SwitchPositionIn(BaseModel):
    position: str


# ---------- Users ----------
class PositionIn(BaseModel):
    name: str
    signing_authority: bool = False


class UserCreate(BaseModel):
    name: str
    email: EmailStr
    password: str = Field(min_length=6)
    roles: List[str] = []
    positions: List[PositionIn] = []
    pin: Optional[str] = None


class UserUpdate(BaseModel):
    name: Optional[str] = None
    roles: Optional[List[str]] = None
    positions: Optional[List[PositionIn]] = None
    status: Optional[str] = None


class RoleIn(BaseModel):
    name: str
    permissions: List[str] = []


class SigningAuthorityIn(BaseModel):
    document_type: str
    position: str
    sequence: int = 1
    status: str = "active"


# ---------- Documents ----------
class DocumentCreate(BaseModel):
    title: str
    type: str
    subject: Optional[str] = ""
    description: Optional[str] = ""
    template_id: Optional[str] = None
    fields: dict = {}
    content_rendered: Optional[str] = None


class DocumentUpdate(BaseModel):
    title: Optional[str] = None
    subject: Optional[str] = None
    description: Optional[str] = None
    fields: Optional[dict] = None
    content_rendered: Optional[str] = None
    change_description: Optional[str] = "Revisi dokumen"


class SignersIn(BaseModel):
    signers: List[dict]  # [{user_id, name, position, sequence}]


class ApproveIn(BaseModel):
    note: Optional[str] = ""


class RejectIn(BaseModel):
    reason: str


class SignIn(BaseModel):
    pin: str
    position: Optional[str] = None


class AssignNumberIn(BaseModel):
    pass


# ---------- Templates ----------
class TemplateField(BaseModel):
    key: str
    label: str
    type: str = "text"
    required: bool = True


class TemplateIn(BaseModel):
    name: str
    type: str
    content_html: str
    fields: List[TemplateField] = []
    active: bool = True


# ---------- Numbering ----------
class NumberingRuleIn(BaseModel):
    document_type: str
    prefix: str
    format: str = "{prefix}/{seq:04d}/RH/{roman}/{year}"
    counter: int = 0


# ---------- Reports ----------
class ReportIn(BaseModel):
    report_type: str
    period_start: Optional[str] = None
    period_end: Optional[str] = None
    year: Optional[int] = None
    document_type: Optional[str] = None
    data: dict = {}
