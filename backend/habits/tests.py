from io import StringIO
from unittest.mock import patch
from uuid import uuid4

from django.core.management import call_command
from django.core.management.base import CommandError
from django.urls import reverse
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APITestCase

from config.authentication import SupabaseUser
from checkins.models import CheckIn
from habits.management.commands.seed_sample_data import SAMPLE_USER_ID
from habits.models import Habit


class HabitPaginationTests(APITestCase):
    def setUp(self):
        self.user = SupabaseUser(
            user_id=uuid4(),
            email="pagination@example.com",
        )
        self.client.force_authenticate(user=self.user)

        for index in range(12):
            Habit.objects.create(
                user_id=self.user.id,
                title=f"Habit {index + 1}",
                description=f"Pagination habit {index + 1}",
                frequency="daily",
            )

        self.url = reverse("habit-list-create")

    def test_habit_first_page_is_paginated(self):
        response = self.client.get(self.url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 12)
        self.assertEqual(len(response.data["results"]), 10)
        self.assertIsNone(response.data["previous"])
        self.assertIsNotNone(response.data["next"])

    def test_habit_next_page_returns_remaining_records(self):
        first_response = self.client.get(self.url)
        next_url = first_response.data["next"]

        response = self.client.get(next_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 12)
        self.assertEqual(len(response.data["results"]), 2)
        self.assertIsNotNone(response.data["previous"])
        self.assertIsNone(response.data["next"])


class HabitAuthorizationTests(APITestCase):
    def setUp(self):
        self.user_id = uuid4()
        self.other_user_id = uuid4()
        self.habit = Habit.objects.create(
            user_id=self.user_id,
            title="Owned habit",
            frequency="daily",
        )
        self.other_habit = Habit.objects.create(
            user_id=self.other_user_id,
            title="Another user's habit",
            frequency="daily",
        )
        self.url = reverse("habit-list-create")

    def test_normal_user_can_access_only_owned_habits(self):
        self.client.force_authenticate(
            user=SupabaseUser(self.user_id, role="user")
        )

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(response.data["results"][0]["id"], self.habit.id)

    def test_administrator_can_access_owned_habits_without_cross_user_access(self):
        self.client.force_authenticate(
            user=SupabaseUser(self.user_id, role="admin")
        )

        own_response = self.client.get(
            reverse("habit-detail", args=[self.habit.id])
        )
        other_response = self.client.get(
            reverse("habit-detail", args=[self.other_habit.id])
        )

        self.assertEqual(own_response.status_code, status.HTTP_200_OK)
        self.assertEqual(other_response.status_code, status.HTTP_404_NOT_FOUND)

    def test_normal_user_cannot_modify_or_delete_another_users_habit(self):
        self.client.force_authenticate(
            user=SupabaseUser(self.user_id, role="user")
        )
        detail_url = reverse("habit-detail", args=[self.other_habit.id])

        update_response = self.client.patch(
            detail_url,
            {"title": "Tampered title"},
            format="json",
        )
        delete_response = self.client.delete(detail_url)

        self.other_habit.refresh_from_db()
        self.assertEqual(update_response.status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(delete_response.status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(self.other_habit.title, "Another user's habit")

    def test_unsupported_role_is_forbidden(self):
        self.client.force_authenticate(
            user=SupabaseUser(self.user_id, role="moderator")
        )

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_unauthenticated_request_is_unauthorized(self):
        response = self.client.get(self.url)

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_request_body_cannot_assign_habit_to_another_user_or_set_role(self):
        self.client.force_authenticate(
            user=SupabaseUser(self.user_id, role="user")
        )

        response = self.client.post(
            self.url,
            {
                "title": "Server-owned habit",
                "description": "",
                "frequency": "daily",
                "user_id": str(self.other_user_id),
                "role": "admin",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        created_habit = Habit.objects.get(id=response.data["id"])
        self.assertEqual(created_habit.user_id, self.user_id)


class SampleDataCommandTests(TestCase):
    def run_seed_command(self, output):
        with patch(
            "habits.management.commands.seed_sample_data.ensure_safe_target"
        ):
            call_command("seed_sample_data", stdout=output)

    def test_seed_command_is_idempotent(self):
        first_output = StringIO()
        second_output = StringIO()

        self.run_seed_command(first_output)
        first_habit_count = Habit.objects.filter(
            user_id=SAMPLE_USER_ID
        ).count()
        first_checkin_count = CheckIn.objects.filter(
            habit__user_id=SAMPLE_USER_ID
        ).count()

        self.run_seed_command(second_output)

        self.assertEqual(first_habit_count, 10)
        self.assertEqual(first_checkin_count, 30)
        self.assertEqual(
            Habit.objects.filter(user_id=SAMPLE_USER_ID).count(),
            first_habit_count,
        )
        self.assertEqual(
            CheckIn.objects.filter(habit__user_id=SAMPLE_USER_ID).count(),
            first_checkin_count,
        )
        self.assertIn("0 habits and 0 check-ins created", second_output.getvalue())

    def test_seed_command_refuses_when_debug_is_disabled(self):
        with self.settings(DEBUG=False):
            with self.assertRaises(CommandError):
                call_command("seed_sample_data", stdout=StringIO())

    def test_seed_command_refuses_the_configured_database(self):
        with self.settings(DEBUG=True):
            with self.assertRaises(CommandError):
                call_command("seed_sample_data", stdout=StringIO())
