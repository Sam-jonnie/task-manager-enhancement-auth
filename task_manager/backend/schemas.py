from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, EmailStr, Field


# Auth / User schemas
class UserCreate(BaseModel):
    full_name: str = Field(..., min_length=1, example="Jane Doe")
    email: EmailStr = Field(..., example="jane@example.com")
    password: str = Field(..., min_length=8, example="StrongPassword123")


class UserResponse(BaseModel):
    id: int
    full_name: str
    email: EmailStr
    role: str
    created_at: datetime

    class Config:
        from_attributes = True  


class LoginRequest(BaseModel):
    email: EmailStr = Field(..., example="jane@example.com")
    password: str = Field(..., example="StrongPassword123")


class Token(BaseModel):

    access_token: str
    token_type: str = "bearer"


class TokenPair(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class RefreshRequest(BaseModel):
    refresh_token: str


class UserRoleUpdate(BaseModel):
    role: str = Field(..., example="admin", description="Either 'user' or 'admin'")


# Task schemas

class TaskBase(BaseModel):
    title: str = Field(..., example="Finish assignment")
    description: Optional[str] = Field(None, example="Submit before Friday")
    status: Optional[str] = Field("Pending", example="Pending")


class TaskCreate(TaskBase):
    pass

class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None


class TaskResponse(TaskBase):
    id: int
    user_id: int

    class Config:
        from_attributes = True


class TaskListResponse(BaseModel):
    items: List[TaskResponse]
    total: int
    skip: int
    limit: int
