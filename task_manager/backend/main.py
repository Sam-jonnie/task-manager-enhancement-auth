import os
from datetime import datetime, timezone

from fastapi import Depends, FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from typing import List, Optional

import models
import schemas
from database import Base, SessionLocal, engine
from auth import (
    bearer_scheme,
    create_access_token,
    create_refresh_token,
    decode_token,
    get_current_user,
    get_db,
    hash_password,
    is_token_revoked,
    require_admin,
    revoke_token,
    verify_password,
)

Base.metadata.create_all(bind=engine)


def _bootstrap_admin() -> None:
    admin_email = os.getenv("ADMIN_EMAIL")
    admin_password = os.getenv("ADMIN_PASSWORD")
    if not admin_email or not admin_password:
        return

    db = SessionLocal()
    try:
        existing = db.query(models.User).filter(models.User.email == admin_email).first()
        if existing:
            if existing.role != "admin":
                existing.role = "admin"
                db.commit()
            return

        admin = models.User(
            full_name=os.getenv("ADMIN_FULL_NAME", "Admin"),
            email=admin_email,
            hashed_password=hash_password(admin_password),
            role="admin",
        )
        db.add(admin)
        db.commit()
    finally:
        db.close()


_bootstrap_admin()

# Swagger customization
tags_metadata = [
    {
        "name": "auth",
        "description": "Register, log in, refresh/revoke tokens, and look "
        "up the currently authenticated user.",
    },
    {
        "name": "tasks",
        "description": "Create, read, update, delete, search, filter and "
        "paginate tasks. Every endpoint here requires a Bearer token and "
        "only ever returns/affects the logged-in user's own tasks.",
    },
    {
        "name": "admin",
        "description": "Admin-only endpoints (role-based access control). "
        "Requires a token belonging to a user with role 'admin'.",
    },
]

app = FastAPI(
    title="Task Manager API",
    description=(
        "A CRUD API to manage tasks, built on SQLite + SQLAlchemy, secured "
        "with JWT authentication so every user only ever sees and edits "
        "their own tasks.\n\n"
        "Click **Authorize** and paste the access token you got back from "
        "`POST /auth/login` to unlock the task endpoints below."
    ),
    version="3.0.0",
    contact={"name": "Samuel Jonathan R"},
    license_info={"name": "Samuel"},
    openapi_tags=tags_metadata,
)

# CORS allows the React frontend to call this API from the browser
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# AUTH ROUTES

@app.post(
    "/auth/signup",
    response_model=schemas.UserResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["auth"],
    summary="Register a new user",
    response_description="The user that was created",
)
def signup(user_in: schemas.UserCreate, db: Session = Depends(get_db)):
    existing = db.query(models.User).filter(models.User.email == user_in.email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email is already registered",
        )

    user = models.User(
        full_name=user_in.full_name,
        email=user_in.email,
        hashed_password=hash_password(user_in.password),
        role="user",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@app.post(
    "/auth/login",
    response_model=schemas.TokenPair,
    tags=["auth"],
    summary="Log in and receive a JWT access + refresh token pair",
    response_description="A short-lived access token and a longer-lived refresh token",
)
def login(credentials: schemas.LoginRequest, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.email == credentials.email).first()
    if not user or not verify_password(credentials.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
        )

    return schemas.TokenPair(
        access_token=create_access_token(user.id),
        refresh_token=create_refresh_token(user.id),
    )


@app.post(
    "/auth/refresh",
    response_model=schemas.TokenPair,
    tags=["auth"],
    summary="Exchange a refresh token for a new access + refresh token pair",
    description=(
        "Refresh tokens are rotated: the one you send is immediately "
        "blacklisted and a brand new access/refresh pair is returned. "
        "Reusing an old refresh token after this will fail."
    ),
)
def refresh(body: schemas.RefreshRequest, db: Session = Depends(get_db)):
    payload = decode_token(body.refresh_token, expected_type="refresh")

    if is_token_revoked(payload.get("jti"), db):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token has been revoked. Please log in again.",
        )

    user = db.query(models.User).filter(models.User.id == int(payload["sub"])).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User no longer exists")

    expires_at = datetime.fromtimestamp(payload["exp"], tz=timezone.utc)
    revoke_token(payload["jti"], expires_at, db)

    return schemas.TokenPair(
        access_token=create_access_token(user.id),
        refresh_token=create_refresh_token(user.id),
    )


@app.post(
    "/auth/logout",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["auth"],
    summary="Log out (blacklist the current access + refresh tokens)",
    description=(
        "Blacklists the access token used to authenticate this request, "
        "and — if provided — the refresh token in the request body, so "
        "neither can be used again even though they haven't expired yet."
    ),
)
def logout(
    body: schemas.RefreshRequest,
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    access_payload = decode_token(credentials.credentials, expected_type="access")
    access_expires_at = datetime.fromtimestamp(access_payload["exp"], tz=timezone.utc)
    revoke_token(access_payload["jti"], access_expires_at, db)

    if body.refresh_token:
        try:
            refresh_payload = decode_token(body.refresh_token, expected_type="refresh")
            refresh_expires_at = datetime.fromtimestamp(refresh_payload["exp"], tz=timezone.utc)
            revoke_token(refresh_payload["jti"], refresh_expires_at, db)
        except HTTPException:
            pass  # already invalid/expired — nothing to revoke

    return None


@app.get(
    "/auth/me",
    response_model=schemas.UserResponse,
    tags=["auth"],
    summary="Get the currently logged-in user",
)
def read_current_user(current_user: models.User = Depends(get_current_user)):
    return current_user


# TASK ROUTES (all protected — require a valid Bearer token)

def _get_owned_task(task_id: int, db: Session, current_user: models.User) -> models.Task:
    task = db.query(models.Task).filter(models.Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if task.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You don't have permission to access this task",
        )
    return task


# CREATE a task
@app.post(
    "/tasks",
    response_model=schemas.TaskResponse,
    status_code=201,
    tags=["tasks"],
    summary="Create a task",
    response_description="The task that was created",
)
def create_task(
    task: schemas.TaskCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    new_task = models.Task(**task.dict(), user_id=current_user.id)
    db.add(new_task)
    db.commit()
    db.refresh(new_task)  # refresh to get the auto-generated id
    return new_task


# READ tasks: supports search, status filter, and pagination — scoped to the
# logged-in user only.
@app.get(
    "/tasks",
    response_model=schemas.TaskListResponse,
    tags=["tasks"],
    summary="List your tasks",
    description=(
        "Returns a page of the logged-in user's own tasks. Use `search` to "
        "match against title/description, `status` to filter by "
        "Pending/Completed, and `skip`/`limit` to paginate."
    ),
)
def get_tasks(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
    search: Optional[str] = Query(None, description="Search title or description"),
    status: Optional[str] = Query(None, description="Filter by 'Pending' or 'Completed'"),
    skip: int = Query(0, ge=0, description="Number of tasks to skip"),
    limit: int = Query(10, ge=1, le=100, description="Max tasks to return"),
):
    query = db.query(models.Task).filter(models.Task.user_id == current_user.id)

    if status:
        query = query.filter(models.Task.status == status)

    if search:
        like_pattern = f"%{search}%"
        query = query.filter(
            (models.Task.title.ilike(like_pattern))
            | (models.Task.description.ilike(like_pattern))
        )

    total = query.count()
    items = query.offset(skip).limit(limit).all()

    return schemas.TaskListResponse(items=items, total=total, skip=skip, limit=limit)


# READ one task by id
@app.get(
    "/tasks/{task_id}",
    response_model=schemas.TaskResponse,
    tags=["tasks"],
    summary="Get a single task",
)
def get_task(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    return _get_owned_task(task_id, db, current_user)


# UPDATE a task
@app.put(
    "/tasks/{task_id}",
    response_model=schemas.TaskResponse,
    tags=["tasks"],
    summary="Update a task",
)
def update_task(
    task_id: int,
    task_update: schemas.TaskUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    task = _get_owned_task(task_id, db, current_user)

    # only update fields users actually sent
    for key, value in task_update.dict(exclude_unset=True).items():
        setattr(task, key, value)

    db.commit()
    db.refresh(task)
    return task


# DELETE a task
@app.delete(
    "/tasks/{task_id}",
    status_code=204,
    tags=["tasks"],
    summary="Delete a task",
)
def delete_task(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    task = _get_owned_task(task_id, db, current_user)
    db.delete(task)
    db.commit()
    return None


# ADMIN ROUTES (role-based access control — require role == "admin")

@app.get(
    "/admin/users",
    response_model=List[schemas.UserResponse],
    tags=["admin"],
    summary="List all users (admin only)",
)
def list_all_users(
    db: Session = Depends(get_db),
    admin_user: models.User = Depends(require_admin),
):
    return db.query(models.User).order_by(models.User.id).all()


@app.put(
    "/admin/users/{user_id}/role",
    response_model=schemas.UserResponse,
    tags=["admin"],
    summary="Change a user's role (admin only)",
)
def update_user_role(
    user_id: int,
    role_update: schemas.UserRoleUpdate,
    db: Session = Depends(get_db),
    admin_user: models.User = Depends(require_admin),
):
    if role_update.role not in ("user", "admin"):
        raise HTTPException(status_code=400, detail="role must be 'user' or 'admin'")

    target = db.query(models.User).filter(models.User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="User not found")

    target.role = role_update.role
    db.commit()
    db.refresh(target)
    return target


@app.get(
    "/admin/tasks",
    response_model=schemas.TaskListResponse,
    tags=["admin"],
    summary="List every user's tasks (admin only)",
    description="Same search/status/skip/limit params as GET /tasks, but not scoped to a single user.",
)
def list_all_tasks(
    db: Session = Depends(get_db),
    admin_user: models.User = Depends(require_admin),
    search: Optional[str] = Query(None, description="Search title or description"),
    status: Optional[str] = Query(None, description="Filter by 'Pending' or 'Completed'"),
    skip: int = Query(0, ge=0),
    limit: int = Query(10, ge=1, le=100),
):
    query = db.query(models.Task)

    if status:
        query = query.filter(models.Task.status == status)
    if search:
        like_pattern = f"%{search}%"
        query = query.filter(
            (models.Task.title.ilike(like_pattern))
            | (models.Task.description.ilike(like_pattern))
        )

    total = query.count()
    items = query.offset(skip).limit(limit).all()
    return schemas.TaskListResponse(items=items, total=total, skip=skip, limit=limit)
