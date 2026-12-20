from django.conf import settings
from django.test import Client, SimpleTestCase


class ProductionCorsConfigurationTests(SimpleTestCase):
    frontend_origins = (
        "https://client-server-project-223009022-ntezimana-venuste-7y-l12m724rp.vercel.app",
        "https://client-server-project-223009022-nte-rho.vercel.app",
    )

    def test_only_configured_frontends_are_trusted(self):
        self.assertFalse(
            getattr(settings, "CORS_ALLOW_ALL_ORIGINS", False)
        )
        self.assertTrue(
            set(self.frontend_origins).issubset(
                settings.CORS_ALLOWED_ORIGINS
            )
        )
        self.assertTrue(
            set(self.frontend_origins).issubset(
                settings.CSRF_TRUSTED_ORIGINS
            )
        )

    def test_preflight_allows_frontends_authorization_and_options(self):
        for origin in self.frontend_origins:
            with self.subTest(origin=origin):
                response = Client().options(
                    "/api/habits/",
                    HTTP_ORIGIN=origin,
                    HTTP_ACCESS_CONTROL_REQUEST_METHOD="POST",
                    HTTP_ACCESS_CONTROL_REQUEST_HEADERS=(
                        "authorization,content-type"
                    ),
                )

                self.assertEqual(response.status_code, 200)
                self.assertEqual(
                    response["Access-Control-Allow-Origin"],
                    origin,
                )
                allowed_headers = {
                    header.strip().lower()
                    for header in response[
                        "Access-Control-Allow-Headers"
                    ].split(",")
                }
                allowed_methods = {
                    method.strip().upper()
                    for method in response[
                        "Access-Control-Allow-Methods"
                    ].split(",")
                }
                self.assertIn("authorization", allowed_headers)
                self.assertIn("content-type", allowed_headers)
                self.assertIn("OPTIONS", allowed_methods)
                self.assertIn("POST", allowed_methods)

    def test_cors_middleware_precedes_common_middleware(self):
        self.assertLess(
            settings.MIDDLEWARE.index(
                "corsheaders.middleware.CorsMiddleware"
            ),
            settings.MIDDLEWARE.index(
                "django.middleware.common.CommonMiddleware"
            ),
        )
