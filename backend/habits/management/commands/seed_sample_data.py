from datetime import date, timedelta
from pathlib import Path
from uuid import UUID

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import connection, transaction

from checkins.models import CheckIn
from habits.models import Habit


SAMPLE_USER_ID = UUID(int=1)
SAMPLE_START_DATE = date(2026, 12, 1)
SAMPLE_HABITS = (
    ("Drink water", "Drink water throughout the day."),
    ("Morning stretch", "Spend a few minutes stretching after waking."),
    ("Read for 20 minutes", "Read a book or other learning material."),
    ("Practice a language", "Practice vocabulary or conversation."),
    ("Walk outdoors", "Take a walk outside."),
    ("Write in a journal", "Reflect on the day in a journal."),
    ("Meditate", "Complete a short mindfulness session."),
    ("Plan tomorrow", "Prepare priorities for the next day."),
    ("Eat a serving of fruit", "Include fruit as part of a meal or snack."),
    ("Keep a regular bedtime", "Follow a consistent bedtime routine."),
)


def ensure_safe_target():
    if not settings.DEBUG:
        raise CommandError(
            "Sample data generation is disabled unless DEBUG is enabled."
        )

    expected_database = (settings.BASE_DIR / "sample_data.sqlite3").resolve()
    if (
        connection.vendor != "sqlite"
        or Path(connection.settings_dict["NAME"]).resolve() != expected_database
    ):
        raise CommandError(
            "Refusing to seed data outside the dedicated local "
            "sample_data.sqlite3 database."
        )


def seed_sample_records():
    created_habits = 0
    created_checkins = 0

    with transaction.atomic():
        for title, description in SAMPLE_HABITS:
            habit, habit_created = Habit.objects.get_or_create(
                user_id=SAMPLE_USER_ID,
                title=title,
                defaults={
                    "description": description,
                    "frequency": "daily",
                },
            )
            created_habits += int(habit_created)

            for offset in range(3):
                _, checkin_created = CheckIn.objects.get_or_create(
                    habit=habit,
                    date=SAMPLE_START_DATE + timedelta(days=offset),
                    defaults={
                        "completed": True,
                        "note": "",
                    },
                )
                created_checkins += int(checkin_created)

    return created_habits, created_checkins


class Command(BaseCommand):
    help = "Create a repeatable sample dataset in the dedicated local SQLite database."

    def handle(self, *args, **options):
        ensure_safe_target()
        habits_created, checkins_created = seed_sample_records()

        self.stdout.write(
            self.style.SUCCESS(
                "Sample dataset ready: "
                f"{habits_created} habits and {checkins_created} check-ins "
                "created. Existing records were preserved."
            )
        )
