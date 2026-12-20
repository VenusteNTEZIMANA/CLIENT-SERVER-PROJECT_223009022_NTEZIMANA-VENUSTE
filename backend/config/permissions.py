from rest_framework.permissions import BasePermission


class IsHabitTrackerRole(BasePermission):
    message = "Your application role is not permitted to access this resource."

    def has_permission(self, request, view):
        return getattr(request.user, "role", None) in {"user", "admin"}
