import time
from types import SimpleNamespace
from unittest.mock import patch
from uuid import uuid4

import jwt
from cryptography.hazmat.primitives.asymmetric import ec
from django.test import SimpleTestCase
from django.test import override_settings
from rest_framework import status
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.test import APIRequestFactory

from authentication.views import SupabaseMeView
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


class SupabaseJWTSignatureValidationTests(SimpleTestCase):
    supabase_url = "https://unit-test.supabase.co"

    def setUp(self):
        self.private_key = ec.generate_private_key(ec.SECP256R1())
        self.public_key = self.private_key.public_key()
        self.user_id = uuid4()

    def make_claims(self):
        now = int(time.time())
        return {
            "sub": str(self.user_id),
            "role": "authenticated",
            "aud": "authenticated",
            "iss": f"{self.supabase_url}/auth/v1",
            "iat": now,
            "exp": now + 60,
            "email": "jwt-test@example.invalid",
            "app_metadata": {"role": "user"},
            "user_metadata": {"role": "admin"},
        }

    def authenticate_token(self, claims, signing_key=None):
        token = jwt.encode(
            claims,
            signing_key or self.private_key,
            algorithm="ES256",
        )
        request = APIRequestFactory().get(
            "/api/auth/me/",
            HTTP_AUTHORIZATION=f"Bearer {token}",
        )
        with patch(
            "config.authentication.get_supabase_jwks_client"
        ) as get_jwks_client:
            get_jwks_client.return_value.get_signing_key_from_jwt.return_value = (
                SimpleNamespace(key=self.public_key)
            )
            return SupabaseJWTAuthentication().authenticate(request)

    @override_settings(SUPABASE_URL="https://unit-test.supabase.co")
    def test_valid_es256_token_is_accepted(self):
        user, claims = self.authenticate_token(self.make_claims())

        self.assertEqual(user.id, self.user_id)
        self.assertEqual(user.role, "user")
        self.assertEqual(claims["aud"], "authenticated")

    @override_settings(SUPABASE_URL="https://unit-test.supabase.co")
    def test_invalid_signature_is_rejected(self):
        other_key = ec.generate_private_key(ec.SECP256R1())

        with self.assertRaises(AuthenticationFailed):
            self.authenticate_token(self.make_claims(), signing_key=other_key)

    @override_settings(SUPABASE_URL="https://unit-test.supabase.co")
    def test_invalid_issuer_audience_expiry_and_subject_are_rejected(self):
        invalid_claims = (
            {"iss": "https://wrong.example/auth/v1"},
            {"aud": "wrong-audience"},
            {"exp": int(time.time()) - 1},
            {"sub": "not-a-uuid"},
        )

        for overrides in invalid_claims:
            with self.subTest(overrides=overrides):
                claims = self.make_claims()
                claims.update(overrides)
                with self.assertRaises(AuthenticationFailed):
                    self.authenticate_token(claims)


class MalformedBearerHeaderTests(SimpleTestCase):
    @staticmethod
    def request_with_invalid_utf8_bearer():
        request = APIRequestFactory().get("/api/auth/me/")
        request.META["HTTP_AUTHORIZATION"] = b"Bearer \xff"
        return request

    def test_invalid_utf8_bearer_header_raises_authentication_failed(self):
        with self.assertRaises(AuthenticationFailed):
            SupabaseJWTAuthentication().authenticate(
                self.request_with_invalid_utf8_bearer()
            )

    def test_invalid_utf8_bearer_header_returns_http_401(self):
        response = SupabaseMeView.as_view()(
            self.request_with_invalid_utf8_bearer()
        )

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
