
from datetime import timedelta

from django.db import IntegrityError, transaction
from django.utils import timezone

from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from config.permissions import IsHabitTrackerRole
from habits.models import Habit
from .models import CheckIn
from .serializers import CheckInSerializer


class CheckInListCreateView(generics.ListCreateAPIView):
    serializer_class = CheckInSerializer
    permission_classes = [IsAuthenticated, IsHabitTrackerRole]

    def get_queryset(self):
        return CheckIn.objects.filter(
            habit__user_id=self.request.user.id
        ).select_related("habit").order_by("-date")

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            with transaction.atomic():
                serializer.save()

        except IntegrityError:
            habit = serializer.validated_data["habit"]
            check_date = serializer.validated_data["date"]
            duplicate_exists = CheckIn.objects.filter(
                habit=habit,
                date=check_date,
            ).exists()

            if duplicate_exists:
                return Response(
                    {
                        "detail": (
                            "You have already checked in "
                            "for this habit on this date."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            raise

        return Response(
            serializer.data,
            status=status.HTTP_201_CREATED
        )


class CheckInDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = CheckInSerializer
    permission_classes = [IsAuthenticated, IsHabitTrackerRole]

    def get_queryset(self):
        return CheckIn.objects.filter(
            habit__user_id=self.request.user.id
        )


class LongestStreakView(APIView):
    permission_classes = [IsAuthenticated, IsHabitTrackerRole]

    def get(self, request):
        habit_id = request.query_params.get("habit_id")
        habit = None

        if habit_id is not None:
            if not habit_id.strip():
                return Response(
                    {"detail": "habit_id cannot be empty."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            try:
                habit_id = int(habit_id)
            except (TypeError, ValueError):
                return Response(
                    {"detail": "habit_id must be a valid integer."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if habit_id <= 0:
                return Response(
                    {"detail": "habit_id must be a positive integer."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            habit = Habit.objects.filter(
                id=habit_id,
                user_id=request.user.id,
            ).first()

            if habit is None:
                return Response(
                    {"detail": "Habit not found."},
                    status=status.HTTP_404_NOT_FOUND,
                )

        checkins = CheckIn.objects.filter(
            habit__user_id=request.user.id,
            completed=True
        )

        if habit is not None:
            checkins = checkins.filter(habit_id=habit.id)

        today = timezone.localdate()
        dates_by_habit = {}
        for habit_id_value, checkin_date in checkins.values_list(
            "habit_id", "date"
        ).order_by("habit_id", "date"):
            dates_by_habit.setdefault(habit_id_value, set()).add(checkin_date)

        current_streak = 0
        longest_streak = 0

        for dates_set in dates_by_habit.values():
            dates = sorted(dates_set)
            habit_longest_streak = 0
            running_streak = 0
            previous_date = None

            for checkin_date in dates:
                if (
                    previous_date is not None
                    and (checkin_date - previous_date).days == 1
                ):
                    running_streak += 1
                else:
                    running_streak = 1

                habit_longest_streak = max(
                    habit_longest_streak,
                    running_streak,
                )
                previous_date = checkin_date

            longest_streak = max(longest_streak, habit_longest_streak)

            latest_date = dates[-1]
            if latest_date in (today, today - timedelta(days=1)):
                habit_current_streak = 1
                for index in range(len(dates) - 1, 0, -1):
                    if (dates[index] - dates[index - 1]).days == 1:
                        habit_current_streak += 1
                    else:
                        break
                current_streak = max(current_streak, habit_current_streak)

        return Response({
            "habit_id": habit.id if habit is not None else None,
            "current_streak": current_streak,
            "longest_streak": longest_streak
        })