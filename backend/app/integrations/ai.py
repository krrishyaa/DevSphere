from __future__ import annotations

import time
from dataclasses import dataclass
from typing import Protocol

import httpx

from app.core.config import Settings


class AIProviderError(RuntimeError):
    pass


class AIProvider(Protocol):
    def generate(self, *, system_instruction: str, contents: list[dict]) -> str: ...

    def close(self) -> None: ...


class GeminiProvider:
    def __init__(self, settings: Settings, client: httpx.Client | None = None):
        self.settings = settings
        self.client = client or httpx.Client(timeout=httpx.Timeout(75.0, connect=5.0))
        self._owns_client = client is None

    def close(self) -> None:
        if self._owns_client:
            self.client.close()

    def generate(self, *, system_instruction: str, contents: list[dict]) -> str:
        if not self.settings.gemini_api_key:
            raise AIProviderError("AI is disabled. Set GEMINI_API_KEY in backend/.env to enable the assistant.")
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{self.settings.gemini_model}:generateContent"
        try:
            for attempt in range(2):
                response = self.client.post(
                    url,
                    headers={
                        "x-goog-api-key": self.settings.gemini_api_key.get_secret_value(),
                        "Content-Type": "application/json",
                    },
                    json={
                        "systemInstruction": {"parts": [{"text": system_instruction}]},
                        "contents": contents,
                        # Gemini 3 models reject legacy sampling parameters such as temperature.
                        "generationConfig": {
                            "maxOutputTokens": 1000,
                            "thinkingConfig": {"thinkingLevel": "LOW"},
                        },
                    },
                )
                if response.status_code not in {500, 502, 503, 504} or attempt == 1:
                    break
                time.sleep(0.15)
        except httpx.TimeoutException as exc:
            raise AIProviderError("Gemini took too long to respond. Try again.") from exc
        except httpx.HTTPError as exc:
            raise AIProviderError("Gemini could not be reached. Try again later.") from exc
        if response.status_code == 429:
            raise AIProviderError("Gemini rate limit reached. Wait a moment and try again.")
        if response.status_code >= 400:
            raise AIProviderError("Gemini could not complete this request. Check the provider configuration.")
        try:
            body = response.json()
            text = body["candidates"][0]["content"]["parts"][0]["text"]
        except (KeyError, IndexError, TypeError, ValueError) as exc:
            raise AIProviderError("Gemini returned an empty or invalid response.") from exc
        if not isinstance(text, str) or not text.strip():
            raise AIProviderError("Gemini returned an empty response.")
        return text.strip()[:12000]


@dataclass
class MockAIProvider:
    """Explicit test adapter. Never selected by production configuration."""

    response: str = "Mock assistant response for isolated tests."

    def generate(self, *, system_instruction: str, contents: list[dict]) -> str:
        if not system_instruction or not contents:
            raise ValueError("Assistant instructions and conversation contents are required.")
        return self.response

    def close(self) -> None:
        return None


class UnconfiguredAIProvider:
    def generate(self, *, system_instruction: str, contents: list[dict]) -> str:
        raise AIProviderError("AI is disabled. Set GEMINI_API_KEY in backend/.env to enable the assistant.")

    def close(self) -> None:
        return None


def create_ai_provider(settings: Settings) -> AIProvider:
    return GeminiProvider(settings) if settings.gemini_configured else UnconfiguredAIProvider()
