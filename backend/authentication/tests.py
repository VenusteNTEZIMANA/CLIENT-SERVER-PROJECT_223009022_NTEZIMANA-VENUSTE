from types import SimpleNamespace
from unittest.mock import patch
from uuid import uuid4

from django.test import SimpleTestCase
from django.test import override_settings
from rest_framework.test import APIRequestFactory

from config.authentication import (
    SupabaseJWTAuthentication,
    get_application_role,
)


class ApplicationRoleClaimTests(SimpleTestCase):
    def test_role_is_read_from_trusted_app_metadata(self):
        self.assertEqual(
            get_application_role({
                "role": "authenticated",
                "app_metadata": {"role": "admin"},
            }),
            "admin",
        )

    def test_user_metadata_cannot_grant_administrator_role(self):
        self.assertEqual(
            get_application_role({
                "role": "authenticated",
                "user_metadata": {"role": "admin"},
            }),
            "user",
        )

    def test_unknown_app_metadata_role_is_not_normalized_to_user(self):
        self.assertEqual(
            get_application_role({
                "app_metadata": {"role": "moderator"},
            }),
            "moderator",
        )

    def test_non_string_app_metadata_role_is_rejected(self):
        self.assertEqual(
            get_application_role({
                "app_metadata": {"role": ["admin"]},
            }),
            "invalid",
        )

    @override_settings(SUPABASE_URL="https://project.supabase.co")
    @patch("config.authentication.jwt.decode")
    @patch("config.authentication.get_supabase_jwks_client")
    def test_jwt_authentication_assigns_trusted_application_role(
        self,
        get_jwks_client,
        decode_token,
    ):
        user_id = uuid4()
        decode_token.return_value = {
            "sub": str(user_id),
            "role": "authenticated",
            "app_metadata": {"role": "admin"},
            "user_metadata": {"role": "user"},
        }
        get_jwks_client.return_value.get_signing_key_from_jwt.return_value = (
            SimpleNamespace(key="test-signing-key")
        )
        request = APIRequestFactory().get(
            "/",
            HTTP_AUTHORIZATION="Bearer signed-access-token",
        )

        user, claims = SupabaseJWTAuthentication().authenticate(request)

        self.assertEqual(user.id, user_id)
        self.assertEqual(user.role, "admin")
        self.assertEqual(user.supabase_role, "authenticated")
        self.assertEqual(claims["app_metadata"]["role"], "admin")
