from datetime import timedelta
from uuid import uuid4

from django.db import IntegrityError, connection, transaction
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from config.authentication import SupabaseUser
from habits.models import Habit
from checkins.models import CheckIn


class CheckInPaginationTests(APITestCase):
    def setUp(self):
        self.user = SupabaseUser(
            user_id=uuid4(),
            email="checkin-pagination@example.com",
        )
        self.client.force_authenticate(user=self.user)

        self.habit = Habit.objects.create(
            user_id=self.user.id,
            title="Daily pagination",
            description="Pagination check-in habit",
            frequency="daily",
        )

        start_date = timezone.localdate()
        for index in range(12):
            CheckIn.objects.create(
                habit=self.habit,
                completed=True,
                note=f"Check-in {index + 1}",
                date=start_date - timedelta(days=index),
            )

        self.url = reverse("checkin-list-create")

    def test_checkin_first_page_is_paginated(self):
        response = self.client.get(self.url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 12)
        self.assertEqual(len(response.data["results"]), 10)
        self.assertIsNone(response.data["previous"])
        self.assertIsNotNone(response.data["next"])

    def test_checkin_next_page_returns_remaining_records(self):
        first_response = self.client.get(self.url)
        next_url = first_response.data["next"]

        response = self.client.get(next_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 12)
        self.assertEqual(len(response.data["results"]), 2)
        self.assertIsNotNone(response.data["previous"])
        self.assertIsNone(response.data["next"])


class StreakAnalyticsTests(APITestCase):
    def setUp(self):
        self.user = SupabaseUser(
            user_id=uuid4(),
            email="streak-owner@example.com",
        )
        self.other_user = SupabaseUser(
            user_id=uuid4(),
            email="streak-other@example.com",
        )
        self.habit = Habit.objects.create(
            user_id=self.user.id,
            title="Streak habit",
            frequency="daily",
        )
        self.other_habit = Habit.objects.create(
            user_id=self.other_user.id,
            title="Other user's habit",
            frequency="daily",
        )
        self.url = reverse("longest-streak")
        self.today = timezone.localdate()

    def authenticate_owner(self):
        self.client.force_authenticate(user=self.user)

    def test_current_and_longest_streak_are_calculated(self):
        self.authenticate_owner()
        for offset in (0, 1, 2, 4, 5):
            CheckIn.objects.create(
                habit=self.habit,
                completed=True,
                date=self.today - timedelta(days=offset),
            )

        response = self.client.get(
            self.url,
            {"habit_id": self.habit.id},
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["habit_id"], self.habit.id)
        self.assertEqual(response.data["current_streak"], 3)
        self.assertEqual(response.data["longest_streak"], 3)

    def test_duplicate_dates_do_not_inflate_streak(self):
        self.authenticate_owner()
        today_checkin = CheckIn.objects.create(
            habit=self.habit,
            completed=True,
            date=self.today,
        )

        response = self.client.get(
            self.url,
            {"habit_id": self.habit.id},
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(today_checkin.date, self.today)
        self.assertEqual(response.data["current_streak"], 1)
        self.assertEqual(response.data["longest_streak"], 1)

    def test_global_analytics_does_not_combine_habits(self):
        self.authenticate_owner()
        second_habit = Habit.objects.create(
            user_id=self.user.id,
            title="Second streak habit",
            frequency="daily",
        )
        CheckIn.objects.create(
            habit=self.habit,
            completed=True,
            date=self.today,
        )
        CheckIn.objects.create(
            habit=second_habit,
            completed=True,
            date=self.today - timedelta(days=1),
        )

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIsNone(response.data["habit_id"])
        self.assertEqual(response.data["current_streak"], 1)
        self.assertEqual(response.data["longest_streak"], 1)

    def test_current_streak_ending_today(self):
        self.authenticate_owner()
        for offset in (0, 1, 2):
            CheckIn.objects.create(
                habit=self.habit,
                completed=True,
                date=self.today - timedelta(days=offset),
            )

        response = self.client.get(
            self.url,
            {"habit_id": self.habit.id},
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["current_streak"], 3)

    def test_current_streak_ending_yesterday(self):
        self.authenticate_owner()
        for offset in (1, 2, 3):
            CheckIn.objects.create(
                habit=self.habit,
                completed=True,
                date=self.today - timedelta(days=offset),
            )

        response = self.client.get(
            self.url,
            {"habit_id": self.habit.id},
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["current_streak"], 3)

    def test_current_streak_is_zero_when_latest_checkin_is_older_than_yesterday(self):
        self.authenticate_owner()
        CheckIn.objects.create(
            habit=self.habit,
            completed=True,
            date=self.today - timedelta(days=2),
        )

        response = self.client.get(
            self.url,
            {"habit_id": self.habit.id},
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["current_streak"], 0)

    def test_global_longest_streak_is_maximum_per_habit(self):
        self.authenticate_owner()
        second_habit = Habit.objects.create(
            user_id=self.user.id,
            title="Longer streak habit",
            frequency="daily",
        )
        for offset in (0, 2):
            CheckIn.objects.create(
                habit=self.habit,
                completed=True,
                date=self.today - timedelta(days=offset),
            )
        for offset in (0, 1, 2, 3):
            CheckIn.objects.create(
                habit=second_habit,
                completed=True,
                date=self.today - timedelta(days=offset),
            )

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIsNone(response.data["habit_id"])
        self.assertEqual(response.data["current_streak"], 4)
        self.assertEqual(response.data["longest_streak"], 4)

    def test_habit_specific_analytics_excludes_other_habits(self):
        self.authenticate_owner()
        second_habit = Habit.objects.create(
            user_id=self.user.id,
            title="Other longer habit",
            frequency="daily",
        )
        CheckIn.objects.create(
            habit=self.habit,
            completed=True,
            date=self.today,
        )
        for offset in (0, 1, 2, 3):
            CheckIn.objects.create(
                habit=second_habit,
                completed=True,
                date=self.today - timedelta(days=offset),
            )

        response = self.client.get(
            self.url,
            {"habit_id": self.habit.id},
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["habit_id"], self.habit.id)
        self.assertEqual(response.data["current_streak"], 1)
        self.assertEqual(response.data["longest_streak"], 1)

    def test_invalid_habit_id_returns_bad_request(self):
        self.authenticate_owner()

        response = self.client.get(
            self.url,
            {"habit_id": "not-an-integer"},
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertIn("habit_id", response.data["detail"])

    def test_missing_habit_id_returns_not_found(self):
        self.authenticate_owner()

        response = self.client.get(
            self.url,
            {"habit_id": 999999},
        )

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_cross_user_habit_returns_not_found(self):
        self.authenticate_owner()

        response = self.client.get(
            self.url,
            {"habit_id": self.other_habit.id},
        )

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)


class CheckInAuthorizationTests(APITestCase):
    def setUp(self):
        self.user_id = uuid4()
        self.other_user_id = uuid4()
        self.habit = Habit.objects.create(
            user_id=self.user_id,
            title="User habit",
            frequency="daily",
        )
        self.other_habit = Habit.objects.create(
            user_id=self.other_user_id,
            title="Other user's habit",
            frequency="daily",
        )
        self.checkin = CheckIn.objects.create(
            habit=self.other_habit,
            date=timezone.localdate(),
        )
        self.url = reverse("checkin-list-create")

    def test_normal_user_can_access_owned_checkins_only(self):
        owned_checkin = CheckIn.objects.create(
            habit=self.habit,
            date=timezone.localdate() - timedelta(days=1),
        )
        self.client.force_authenticate(
            user=SupabaseUser(self.user_id, role="user")
        )

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(
            response.data["results"][0]["id"],
            owned_checkin.id,
        )

    def test_administrator_can_access_owned_analytics_only(self):
        self.client.force_authenticate(
            user=SupabaseUser(self.user_id, role="admin")
        )

        own_response = self.client.get(
            reverse("longest-streak"),
            {"habit_id": self.habit.id},
        )
        other_response = self.client.get(
            reverse("longest-streak"),
            {"habit_id": self.other_habit.id},
        )

        self.assertEqual(own_response.status_code, status.HTTP_200_OK)
        self.assertEqual(other_response.status_code, status.HTTP_404_NOT_FOUND)

    def test_unsupported_role_is_forbidden_from_checkins(self):
        self.client.force_authenticate(
            user=SupabaseUser(self.user_id, role="moderator")
        )

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_unauthenticated_request_is_unauthorized(self):
        response = self.client.get(self.url)

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_user_cannot_create_checkin_for_another_users_habit(self):
        self.client.force_authenticate(
            user=SupabaseUser(self.user_id, role="user")
        )

        response = self.client.post(
            self.url,
            {
                "habit": self.other_habit.id,
                "completed": True,
                "date": (timezone.localdate() - timedelta(days=1)).isoformat(),
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertFalse(
            CheckIn.objects.filter(
                habit=self.other_habit,
                date=timezone.localdate() - timedelta(days=1),
            ).exists()
        )

    def test_user_cannot_retrieve_another_users_checkin(self):
        self.client.force_authenticate(
            user=SupabaseUser(self.user_id, role="user")
        )

        detail_url = reverse("checkin-detail", args=[self.checkin.id])
        get_response = self.client.get(detail_url)
        patch_response = self.client.patch(
            detail_url,
            {"note": "Tampered note"},
            format="json",
        )
        delete_response = self.client.delete(detail_url)

        self.checkin.refresh_from_db()
        self.assertEqual(get_response.status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(patch_response.status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(delete_response.status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(self.checkin.note, "")


class CheckInDatabaseIntegrityTests(TestCase):
    def setUp(self):
        self.habit = Habit.objects.create(
            user_id=uuid4(),
            title="Constraint test habit",
            frequency="daily",
        )

    def test_database_has_primary_keys_and_not_null_columns(self):
        with connection.cursor() as cursor:
            for model in (Habit, CheckIn):
                constraints = connection.introspection.get_constraints(
                    cursor,
                    model._meta.db_table,
                )
                self.assertTrue(
                    any(info.get("primary_key") for info in constraints.values())
                )
                columns = connection.introspection.get_table_description(
                    cursor,
                    model._meta.db_table,
                )
                self.assertTrue(columns)
                self.assertTrue(
                    all(not column.null_ok for column in columns),
                    f"{model.__name__} contains a nullable database column.",
                )

    def test_checkin_habit_foreign_key_is_enforced(self):
        with connection.cursor() as cursor:
            constraints = connection.introspection.get_constraints(
                cursor,
                CheckIn._meta.db_table,
            )
        foreign_keys = [
            info.get("foreign_key")
            for info in constraints.values()
            if info.get("foreign_key")
        ]

        self.assertIn(
            (Habit._meta.db_table, Habit._meta.pk.column),
            foreign_keys,
        )

        missing_habit_id = (
            Habit.objects.order_by("-pk")
            .values_list("pk", flat=True)
            .first()
            or 0
        ) + 10000
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                CheckIn.objects.create(
                    habit_id=missing_habit_id,
                    date=timezone.localdate(),
                )
                if connection.vendor == "postgresql":
                    with connection.cursor() as cursor:
                        cursor.execute("SET CONSTRAINTS ALL IMMEDIATE")
                else:
                    connection.check_constraints(
                        [CheckIn._meta.db_table]
                    )

    def test_database_prevents_duplicate_checkins_for_same_habit_and_date(self):
        checkin_date = timezone.localdate()
        CheckIn.objects.create(habit=self.habit, date=checkin_date)

        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                CheckIn.objects.create(
                    habit=self.habit,
                    date=checkin_date,
                )

    def test_database_has_unique_habit_date_constraint(self):
        with connection.cursor() as cursor:
            constraints = connection.introspection.get_constraints(
                cursor,
                CheckIn._meta.db_table,
            )

        self.assertTrue(
            any(
                info.get("unique")
                and set(info.get("columns") or [])
                == {CheckIn._meta.get_field("habit").column, "date"}
                for info in constraints.values()
            )
        )


class CheckInDuplicateRequestTests(APITestCase):
    def setUp(self):
        self.user = SupabaseUser(user_id=uuid4())
        self.client.force_authenticate(user=self.user)
        self.habit = Habit.objects.create(
            user_id=self.user.id,
            title="Duplicate request habit",
            frequency="daily",
        )
        self.url = reverse("checkin-list-create")
        self.checkin_date = timezone.localdate().isoformat()

    def test_duplicate_checkin_request_returns_clear_error(self):
        data = {
            "habit": self.habit.id,
            "completed": True,
            "date": self.checkin_date,
        }
        first_response = self.client.post(self.url, data, format="json")
        duplicate_response = self.client.post(self.url, data, format="json")

        self.assertEqual(first_response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(
            duplicate_response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(
            duplicate_response.data,
            {
                "detail": (
                    "You have already checked in "
                    "for this habit on this date."
                )
            },
        )
        self.assertEqual(
            CheckIn.objects.filter(
                habit=self.habit,
                date=self.checkin_date,
            ).count(),
            1,
        )
