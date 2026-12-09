"""Seed script — generates demo data for FindAI.

Usage:
    cd findai/backend
    python ../scripts/seed_demo.py

Generates fictional cases with placeholder data.
For a real demo with matching faces, use actual face photos of the same person.
"""

import os
import sys
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

# Add backend to path
sys.path.insert(0, str(Path(__file__).parent.parent / 'backend'))

from app.database import SessionLocal, init_db
from app.models.models import (
    AuditLog, Camera, CameraAlert, FoundPerson, LiveDetection, Match,
    MissingPerson, Notification, VerificationLog,
)
from app.models.user import User
from app.services.auth_service import hash_password

# Fixed (deterministic) IDs: every server instance that seeds the demo data
# creates identical rows, so a login token issued by one instance is valid on
# all of them (serverless hosts may run several instances at once).
_NS = uuid.UUID("6f1c2a4e-9b8d-4c3a-a1f0-0f1da1de0000")


def _sid(key: str) -> str:
    return str(uuid.uuid5(_NS, key))


# ─── Demo Data ────────────────────────────────────────────────

DEMO_CASES = [
    {"name": "Ahmed Khan", "age": 10, "gender": "Male", "guardian_name": "Fatima Khan", "city": "Lahore", "last_seen_location": "Main Market Lahore", "latitude": 31.5497, "longitude": 74.3436, "description": "10-year-old boy, last seen wearing blue school uniform. Carrying a red backpack."},
    {"name": "Ayesha Bibi", "age": 65, "gender": "Female", "guardian_name": "Muhammad Ali", "city": "Karachi", "last_seen_location": "Saddar Karachi", "latitude": 24.8607, "longitude": 67.0011, "description": "Elderly woman with dementia. Wearing white shawl."},
    {"name": "Hassan Raza", "age": 14, "gender": "Male", "guardian_name": "Sara Raza", "city": "Islamabad", "last_seen_location": "F-9 Park Islamabad", "latitude": 33.7294, "longitude": 73.0931, "description": "Teenage boy, tall for his age. Wearing green cricket jersey."},
    {"name": "Zainab Noor", "age": 7, "gender": "Female", "guardian_name": "Noor Muhammad", "city": "Multan", "last_seen_location": "Ghanta Ghar Multan", "latitude": 30.1575, "longitude": 71.5249, "description": "Young girl, pink dress with white shoes. Has a birthmark on left cheek."},
    {"name": "Usman Ali", "age": 12, "gender": "Male", "guardian_name": "Ali Hassan", "city": "Faisalabad", "last_seen_location": "D Ground Faisalabad", "latitude": 31.4504, "longitude": 73.1350, "description": "Boy with glasses. Was on his way home from school."},
    {"name": "Mariam Sheikh", "age": 8, "gender": "Female", "guardian_name": "Sheikh Abdullah", "city": "Rawalpindi", "last_seen_location": "Ayub Park Rawalpindi", "latitude": 33.6844, "longitude": 73.0479, "description": "Girl with braided hair. Wearing yellow kurta."},
    {"name": "Bilal Ahmed", "age": 72, "gender": "Male", "guardian_name": "Ahmed Sheikh", "city": "Peshawar", "last_seen_location": "Qissa Khwani Bazaar", "latitude": 34.0151, "longitude": 71.5249, "description": "Elderly man, walking stick. White shalwar kameez."},
    {"name": "Sana Iqbal", "age": 16, "gender": "Female", "guardian_name": "Iqbal Hussain", "city": "Sialkot", "last_seen_location": "Sialkot Cantt", "latitude": 32.4945, "longitude": 74.5229, "description": "Teenage girl, school uniform. Blue headscarf."},
    {"name": "Hamza Tariq", "age": 5, "gender": "Male", "guardian_name": "Tariq Mahmood", "city": "Gujranwala", "last_seen_location": "Satellite Town Gujranwala", "latitude": 32.1877, "longitude": 74.1945, "description": "Very young child. Loves toy cars. Wearing red t-shirt."},
    {"name": "Rabia Bibi", "age": 45, "gender": "Female", "guardian_name": "Nasir Khan", "city": "Quetta", "last_seen_location": "Jinnah Road Quetta", "latitude": 30.1798, "longitude": 66.9750, "description": "Middle-aged woman. Blue burqa. Has diabetes."},
    {"name": "Owais Malik", "age": 18, "gender": "Male", "guardian_name": "Malik Sarwar", "city": "Lahore", "last_seen_location": "Anarkali Bazaar", "latitude": 31.5580, "longitude": 74.3130, "description": "Young man, tall. Black shalwar kameez. Has a scar on right hand."},
    {"name": "Fatima Zahra", "age": 9, "gender": "Female", "guardian_name": "Zahra Bibi", "city": "Hyderabad", "last_seen_location": "Resham Gali Hyderabad", "latitude": 25.3960, "longitude": 68.3578, "description": "Girl with curly hair. Red and white school uniform."},
    {"name": "Imran Shah", "age": 55, "gender": "Male", "guardian_name": "Shah Nawaz", "city": "Sukkur", "last_seen_location": "Lansdowne Bridge Sukkur", "latitude": 27.7052, "longitude": 68.8571, "description": "Man with beard. Brown shalwar kameez. Hearing impaired."},
    {"name": "Nadia Parveen", "age": 22, "gender": "Female", "guardian_name": "Parveen Akhtar", "city": "Lahore", "last_seen_location": "Liberty Market Lahore", "latitude": 31.5100, "longitude": 74.3400, "description": "Young woman. University student. Last seen with friends."},
    {"name": "Talha Yousaf", "age": 11, "gender": "Male", "guardian_name": "Yousaf Khan", "city": "Karachi", "last_seen_location": "Clifton Beach Karachi", "latitude": 24.8167, "longitude": 67.0167, "description": "Boy who loves swimming. Last seen at the beach."},
]


def seed():
    """Seed the database with demo data."""
    init_db()
    db = SessionLocal()

    # Clear existing data
    db.query(AuditLog).delete()
    db.query(LiveDetection).delete()
    db.query(VerificationLog).delete()
    db.query(Match).delete()
    db.query(CameraAlert).delete()
    db.query(Notification).delete()
    db.query(FoundPerson).delete()
    db.query(MissingPerson).delete()
    db.query(Camera).delete()
    db.query(User).delete()
    db.commit()

    print("Seeding demo data...")

    # ── Create Users ──────────────────────────────────────────
    admin = User(
        id=_sid("user:admin@findai.com"),
        email="admin@findai.com",
        name="Admin User",
        password_hash=hash_password("admin123"),
        role="SUPER_ADMIN",
        phone="+92-300-1234567",
        bio="System administrator for FindAI platform.",
    )
    db.add(admin)

    demo_user = User(
        id=_sid("user:user@findai.com"),
        email="user@findai.com",
        name="Demo User",
        password_hash=hash_password("user123"),
        role="USER",
        phone="+92-300-9876543",
        bio="Demo user for testing FindAI platform.",
    )
    db.add(demo_user)
    db.commit()

    print(f"  Created admin: admin@findai.com / admin123")
    print(f"  Created user:  user@findai.com / user123")

    # ── Create Missing Persons ────────────────────────────────
    persons = []
    for i, case in enumerate(DEMO_CASES):
        # Alternate between admin and demo user as reporter
        reporter_id = admin.id if i % 2 == 0 else demo_user.id
        person = MissingPerson(
            id=_sid(f"case:{i + 1}"),
            case_id=f"MP-{i + 1:04d}",
            name=case["name"],
            age=case["age"],
            gender=case["gender"],
            guardian_name=case["guardian_name"],
            guardian_contact=f"+92-3XX-{1000000 + i}",
            city=case["city"],
            last_seen_location=case["last_seen_location"],
            latitude=case["latitude"],
            longitude=case["longitude"],
            last_seen_time=datetime.now(timezone.utc) - timedelta(hours=i * 3 + 1),
            description=case["description"],
            photo_url=None,
            face_embedding=None,
            status="MISSING",
            reported_by=reporter_id,
        )
        db.add(person)
        persons.append(person)

    # ── Create Cameras ────────────────────────────────────────
    cameras_data = [
        {"name": "CAM-01", "location": "Main Market Lahore", "lat": 31.5497, "lon": 74.3436},
        {"name": "CAM-02", "location": "Alkhidmat Center Lahore", "lat": 31.5204, "lon": 74.3587},
        {"name": "CAM-03", "location": "Central Shelter Lahore", "lat": 31.5700, "lon": 74.3200},
    ]

    cameras = []
    for cam_data in cameras_data:
        cam = Camera(
            id=_sid(f"camera:{cam_data['name']}"),
            camera_name=cam_data["name"],
            location=cam_data["location"],
            latitude=cam_data["lat"],
            longitude=cam_data["lon"],
            status="IDLE",
            source_type="SIMULATED",
            video_source=None,
        )
        db.add(cam)
        cameras.append(cam)

    db.commit()

    # ── Create Notifications ──────────────────────────────────
    db.add(Notification(
        id=_sid("notif:admin-welcome"),
        user_id=admin.id,
        type="SYSTEM",
        title="Welcome to FindAI",
        message="System initialized with demo data. Register missing persons with photos to begin.",
    ))
    db.add(Notification(
        id=_sid("notif:user-welcome"),
        user_id=demo_user.id,
        type="SYSTEM",
        title="Welcome to FindAI",
        message="Your account is ready. You can report missing or found persons.",
    ))
    db.commit()

    print(f"  Created {len(persons)} missing person cases")
    print(f"  Created {len(cameras)} cameras")
    print(f"  Created 2 notifications")
    print("")
    print("Login credentials:")
    print("  Admin: admin@findai.com / admin123")
    print("  User:  user@findai.com / user123")
    print("")
    print("Next steps:")
    print("  1. Start the backend: python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000")
    print("  2. Start the frontend: cd ../frontend && npm run dev")
    print("  3. Login as admin to access admin panel with charts and live camera")
    print("  4. Login as user to report missing/found persons")
    print("")

    db.close()


if __name__ == "__main__":
    seed()
