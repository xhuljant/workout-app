"""Pydantic schemas: the shapes of data coming IN (requests) and going OUT (responses).

FastAPI uses these to:
  - validate and parse incoming JSON automatically (bad input -> a clear 422 error),
  - and to serialize responses.

Keeping schemas separate from the database models is a deliberate safety habit:
the API physically cannot return a field (like password_hash) unless we list it here.
"""
import re
import uuid
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, EmailStr, Field, ConfigDict, field_validator


class UserCreate(BaseModel):
    """Body for POST /api/auth/register."""
    email: EmailStr                                  # validated as an email address
    display_name: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=8, max_length=128)


class UserLogin(BaseModel):
    """Body for POST /api/auth/login."""
    email: EmailStr
    password: str


class UserPublic(BaseModel):
    """A safe, public view of a user. Note there is no password field of any kind."""
    id: uuid.UUID
    email: EmailStr
    display_name: str
    preferences: dict = Field(default_factory=dict)
    # Whether a progress-photo PIN is configured. The hash itself is never exposed.
    photo_pin_set: bool = False
    created_at: datetime

    # from_attributes=True lets Pydantic build this straight from a SQLAlchemy
    # User object (reading user.id, user.email, ... by attribute).
    model_config = ConfigDict(from_attributes=True)


class UserUpdate(BaseModel):
    """Body for PATCH /api/auth/me. Every field optional -- only what's sent changes."""
    display_name: str | None = Field(default=None, min_length=1, max_length=100)
    email: EmailStr | None = None
    preferences: dict | None = None


class PasswordChange(BaseModel):
    """Body for POST /api/auth/change-password."""
    current_password: str
    new_password: str = Field(min_length=8, max_length=128)


_PIN_RE = r"^\d{4,8}$"


class PhotoPinSet(BaseModel):
    """Body for POST /api/auth/photo-pin (set or change the progress-photo PIN).

    When a PIN is already set, either the current PIN or the account password is
    required to change it.
    """
    new_pin: str
    current_pin: str | None = None
    password: str | None = None

    @field_validator("new_pin")
    @classmethod
    def _digits_only(cls, v: str) -> str:
        if not re.match(_PIN_RE, v):
            raise ValueError("PIN must be 4-8 digits.")
        return v


class PhotoPinVerify(BaseModel):
    """Body for POST /api/auth/photo-pin/verify."""
    pin: str


class PhotoPinRemove(BaseModel):
    """Body for DELETE /api/auth/photo-pin. Either the PIN or the account
    password clears the lock."""
    pin: str | None = None
    password: str | None = None


class Token(BaseModel):
    """Returned by register / login / refresh."""
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class RefreshRequest(BaseModel):
    """Body for POST /api/auth/refresh."""
    refresh_token: str


# --- Exercises ---------------------------------------------------------------

_TRACKING_TYPES = {"weight_reps", "reps", "time", "distance_time"}


class ExerciseCreate(BaseModel):
    """Body for POST /api/exercises. Only the name is required; the rest mirror
    the fields in the seeded public library and are all optional."""
    name: str = Field(min_length=1, max_length=200)
    tracking_type: str = "weight_reps"
    category: str | None = Field(default=None, max_length=100)
    equipment: str | None = Field(default=None, max_length=100)
    primary_muscles: list[str] = Field(default_factory=list)
    secondary_muscles: list[str] = Field(default_factory=list)
    instructions: list[str] = Field(default_factory=list)
    # Up to 2 example photos, each an uploaded `data:image/...` URL (the client
    # downscales before sending). External URLs and file paths are rejected so a
    # custom exercise can't point at another host or escape the media directory.
    images: list[str] = Field(default_factory=list)

    @field_validator("tracking_type")
    @classmethod
    def _known_tracking(cls, v: str) -> str:
        return v if v in _TRACKING_TYPES else "weight_reps"

    @field_validator("images")
    @classmethod
    def _clean_images(cls, v: list[str]) -> list[str]:
        cleaned = []
        for item in v:
            item = (item or "").strip()
            if not item:
                continue
            if not item.startswith("data:image/"):
                raise ValueError("Each image must be an uploaded data:image/ URL.")
            if len(item) > 3_000_000:  # ~2 MB of base64
                raise ValueError("Image is too large.")
            cleaned.append(item)
        if len(cleaned) > 2:
            raise ValueError("At most 2 images.")
        return cleaned


class ExerciseUpdate(ExerciseCreate):
    """Body for PUT /api/exercises/{id}. Full desired state, same fields as
    create. Only allowed on custom (user-added) exercises."""


class ExercisePublic(BaseModel):
    """A single exercise as returned by the API."""
    id: uuid.UUID
    name: str
    tracking_type: str
    category: str | None
    equipment: str | None
    force: str | None
    level: str | None
    mechanic: str | None
    primary_muscles: list[str]
    secondary_muscles: list[str]
    instructions: list[str]
    # Relative paths ("<slug>/0.jpg", served from /exercises/) for seeded rows,
    # or `data:image/...` URLs for custom rows.
    images: list[str] = Field(default_factory=list)
    is_custom: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


# --- Workouts --------------------------------------------------------------

SetType = Literal["normal", "warmup", "dropset", "failure"]


class WorkoutSet(BaseModel):
    """One set. Only the fields the exercise's tracking mode uses are filled;
    all stay optional so a half-entered row still saves."""
    weight: float | None = None
    reps: int | None = None
    seconds: int | None = None
    distance: float | None = None
    done: bool = False
    # How this set was performed -- normal, warm-up, drop set, or taken to failure.
    set_type: SetType = "normal"
    # Set by the client when a completed set beats the user's previous best for
    # that exercise. Stored in content so History can show the 🏆 too.
    pr_weight: bool = False
    pr_1rm: bool = False
    pr_reps: bool = False
    pr_time: bool = False
    pr_distance: bool = False


class WorkoutExerciseEntry(BaseModel):
    """One exercise within a workout, with its sets."""
    exercise_id: uuid.UUID | None = None
    name: str
    tracking_type: str = "weight_reps"
    notes: str = ""
    sets: list[WorkoutSet] = Field(default_factory=list)
    # Per-exercise rest override. NULL = fall back to the workout's rest_seconds,
    # then the user's default. Heavier lifts often want a longer rest.
    rest_seconds: int | None = Field(default=None, ge=0, le=3600)


class WorkoutContent(BaseModel):
    """The whole editable body of a workout."""
    exercises: list[WorkoutExerciseEntry] = Field(default_factory=list)


class WorkoutUpdate(BaseModel):
    """Body for PUT /api/workouts/active.

    `content_version` is the version the client last loaded. If it's given and
    doesn't match the server's, the write is rejected with 409 (another device
    saved in between). Omit it to force an unconditional write (old clients).
    """
    content: WorkoutContent
    rest_seconds: int | None = Field(default=None, ge=0, le=3600)
    content_version: int | None = None


class PastWorkoutCreate(BaseModel):
    """Body for POST /api/workouts/past -- log a workout done on an earlier day.
    Created already finished. `content` carries the exercises the user entered;
    without it, `routine_id` prefills from that routine."""
    started_at: datetime
    duration_minutes: int = Field(default=60, ge=1, le=600)
    routine_id: uuid.UUID | None = None
    content: WorkoutContent | None = None
    avg_hr: int | None = Field(default=None, ge=20, le=250)
    calories: int | None = Field(default=None, ge=0, le=10000)


class WorkoutStart(BaseModel):
    """Optional body for POST /api/workouts. At most one of these is set:
    routine_id pre-fills from a routine template; from_workout_id repeats a past
    workout."""
    routine_id: uuid.UUID | None = None
    from_workout_id: uuid.UUID | None = None


class FinishedWorkoutUpdate(BaseModel):
    """Body for PUT /api/workouts/{id} -- corrected content for a finished
    workout (History -> Edit). Same validation as the live workout."""
    content: WorkoutContent


class WorkoutDetailsUpdate(BaseModel):
    """Body for PATCH /api/workouts/{id}/details -- whole-session numbers from
    the user's watch. Both are always written; null clears one."""
    avg_hr: int | None = Field(default=None, ge=20, le=250)
    calories: int | None = Field(default=None, ge=0, le=10000)


class WorkoutPublic(BaseModel):
    """A workout as returned by the API."""
    id: uuid.UUID
    status: str
    routine_id: uuid.UUID | None
    rest_seconds: int | None
    content_version: int
    content: WorkoutContent
    avg_hr: int | None = None
    calories: int | None = None
    started_at: datetime
    finished_at: datetime | None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class WorkoutSummary(BaseModel):
    """A finished workout as it appears in the History list (no full set data)."""
    id: uuid.UUID
    routine_id: uuid.UUID | None
    name: str               # routine name; "" for ad-hoc (routine-less) workouts
    started_at: datetime
    finished_at: datetime | None
    exercise_count: int
    set_count: int          # completed sets only
    volume: float           # sum of weight * reps over completed sets
    avg_hr: int | None = None
    calories: int | None = None


class WorkoutCalendarEntry(BaseModel):
    """One finished workout as a mark on the Calendar view."""
    id: uuid.UUID
    at: datetime            # finished_at, or started_at if never finished
    name: str               # routine name; "" for ad-hoc (routine-less) workouts


class WorkoutTrashItem(BaseModel):
    """A soft-deleted workout, for the Trash screen."""
    id: uuid.UUID
    name: str               # routine name, or "Workout"
    at: datetime            # finished_at / started_at
    deleted_at: datetime
    exercise_count: int


class MeasurementCreate(BaseModel):
    """Body for POST /api/measurements and PUT /api/measurements/{id}.

    `values` are in canonical units (kg / cm / %). PUT sends the full desired
    state, including `photos` -- the complete list of progress photos to keep
    (up to 4), each a base64 data URL.
    """
    measured_on: date
    values: dict[str, float] = Field(default_factory=dict)
    photos: list[str] = Field(default_factory=list, max_length=4)


MeasurementUpdate = MeasurementCreate


class MeasurementListItem(BaseModel):
    """A measurement entry as it appears in the history list / graph feed --
    everything except the (potentially large) photo blobs."""
    id: uuid.UUID
    measured_on: date
    values: dict[str, float]
    photo_count: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class MeasurementPublic(MeasurementListItem):
    """A single entry in full, including its progress photos."""
    photos: list[str]


class MeasurementPhotosItem(BaseModel):
    """One dated entry for the progress-photo timeline: its photos plus that
    day's values, so the client can show them side by side without a per-entry
    round trip. Only entries that actually have photos are returned."""
    id: uuid.UUID
    measured_on: date
    values: dict[str, float]
    photos: list[str]


class MeasurementTrashItem(BaseModel):
    """A soft-deleted measurement entry, for the Trash screen."""
    id: uuid.UUID
    measured_on: date
    deleted_at: datetime
    value_count: int
    photo_count: int


class ExercisePrevious(BaseModel):
    """Last-time performance + all-time bests for one exercise."""
    last_sets: list[WorkoutSet] = Field(default_factory=list)
    best_weight: float | None = None
    best_1rm: float | None = None
    best_reps: int | None = None
    best_seconds: int | None = None
    best_distance: float | None = None


class ExerciseHistoryItem(BaseModel):
    """One exercise the user has actually performed -- feeds the Progress screen's
    Exercises tab picker. Newest activity first."""
    id: uuid.UUID
    name: str
    tracking_type: str
    images: list[str] = Field(default_factory=list)
    last_performed: datetime
    session_count: int


class ExerciseSessionStat(BaseModel):
    """One finished workout's numbers for a given exercise."""
    workout_id: uuid.UUID
    date: datetime
    top_weight: float | None = None
    top_reps: int | None = None
    top_seconds: int | None = None
    top_distance: float | None = None
    best_1rm: float | None = None
    volume: float = 0.0


class ExerciseStats(BaseModel):
    """Everything the exercise detail screen shows for one exercise."""
    tracking_type: str = "weight_reps"
    performed_count: int = 0
    last_performed: datetime | None = None
    # weight_reps
    heaviest_weight: float | None = None
    heaviest_weight_reps: int | None = None
    most_reps: int | None = None
    most_reps_weight: float | None = None
    best_1rm: float | None = None
    best_session_volume: float | None = None
    total_volume: float = 0.0
    # reps / time / distance_time
    total_reps: int | None = None
    longest_seconds: int | None = None
    total_seconds: int | None = None
    farthest_distance: float | None = None
    total_distance: float | None = None
    best_pace: float | None = None   # seconds per mile
    sessions: list[ExerciseSessionStat] = Field(default_factory=list)


# --- Routines ------------------------------------------------------------

class RoutineSet(BaseModel):
    """One planned set in a routine template (no 'done' -- that's a workout thing)."""
    weight: float | None = None
    reps: int | None = None
    seconds: int | None = None
    distance: float | None = None
    set_type: SetType = "normal"


class RoutineExerciseEntry(BaseModel):
    exercise_id: uuid.UUID | None = None
    name: str
    tracking_type: str = "weight_reps"
    sets: list[RoutineSet] = Field(default_factory=list)
    # Per-exercise rest override, carried into workouts started from this routine.
    rest_seconds: int | None = Field(default=None, ge=0, le=3600)


class RoutineContent(BaseModel):
    exercises: list[RoutineExerciseEntry] = Field(default_factory=list)


class RoutineCreate(BaseModel):
    """Body for POST /api/routines and PUT /api/routines/{id}."""
    name: str = Field(min_length=1, max_length=200)
    content: RoutineContent
    folder_id: uuid.UUID | None = None
    rest_seconds: int | None = Field(default=None, ge=0, le=3600)


# PUT uses the same shape as create.
RoutineUpdate = RoutineCreate


class ShareExport(BaseModel):
    """A single routine or logged workout packaged for export/import between
    accounts. Deliberately excludes id/user_id/folder_id -- the importer picks
    where it lands."""
    kind: Literal["routine", "workout"]
    version: int = 1
    name: str
    rest_seconds: int | None = None
    content: RoutineContent


class ShareImport(BaseModel):
    """Body for POST /api/routines/import."""
    name: str = Field(min_length=1, max_length=200)
    folder_id: uuid.UUID | None = None
    payload: ShareExport


class RoutineReorder(BaseModel):
    """Body for PUT /api/routines/order -- routine ids in the desired order,
    within one folder."""
    folder_id: uuid.UUID
    ids: list[uuid.UUID]


class RoutinePublic(BaseModel):
    id: uuid.UUID
    name: str
    position: int
    folder_id: uuid.UUID | None
    rest_seconds: int | None
    content: RoutineContent
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


# --- Folders -----------------------------------------------------------

class FolderCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)


class FolderUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    collapsed: bool | None = None


class FolderReorder(BaseModel):
    """Body for PUT /api/folders/order -- custom folders in the desired order."""
    ids: list[uuid.UUID]


class FolderPublic(BaseModel):
    id: uuid.UUID
    name: str
    position: int
    collapsed: bool
    is_default: bool

    model_config = ConfigDict(from_attributes=True)


# --- Full data export / import ------------------------------------------

class DataExport(BaseModel):
    """Everything one user owns, as a single self-contained JSON document.

    Rows are dumped verbatim (including soft-deleted ones and full JSONB blobs)
    so the file is a real, restorable backup -- not the lossy CSV.
    """
    schema_version: int = 1
    exported_at: datetime
    user: dict
    exercises: list[dict] = Field(default_factory=list)   # custom exercises only
    folders: list[dict] = Field(default_factory=list)
    routines: list[dict] = Field(default_factory=list)
    workouts: list[dict] = Field(default_factory=list)
    measurements: list[dict] = Field(default_factory=list)


class DataImport(BaseModel):
    """Body for POST /api/data/import -- a document produced by /export."""
    schema_version: int = 1
    exercises: list[dict] = Field(default_factory=list)
    folders: list[dict] = Field(default_factory=list)
    routines: list[dict] = Field(default_factory=list)
    workouts: list[dict] = Field(default_factory=list)
    measurements: list[dict] = Field(default_factory=list)


class DataImportResult(BaseModel):
    """Per-table counts from an import. Merge-by-id: existing rows are left alone."""
    inserted: dict[str, int]
    skipped: dict[str, int]


# --- Web Push -------------------------------------------------------------------
class PushSubscriptionKeys(BaseModel):
    p256dh: str
    auth: str


class PushSubscriptionIn(BaseModel):
    """Straight from the browser's PushSubscription.toJSON()."""
    endpoint: str
    keys: PushSubscriptionKeys


class PushUnsubscribeIn(BaseModel):
    endpoint: str


class PushReminderIn(BaseModel):
    """When the current rest countdown will finish."""
    fire_at: datetime
