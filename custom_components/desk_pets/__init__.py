"""Desk Pets: switchable personalities and faces for Home Assistant Assist."""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Callable

from homeassistant.components.frontend import add_extra_js_url
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import config_validation as cv

from .const import (
    CARD_URL,
    CARD_VERSION,
    CONF_CUSTOM_COLOR,
    CONF_CUSTOM_FACE,
    CONF_CUSTOM_NAME,
    CONF_CUSTOM_PROMPT,
    CONF_DEFAULT_PET,
    CONF_SHARED_RULES,
    CUSTOM_PET_ID,
    DEFAULT_SHARED_RULES,
    DOMAIN,
    PETS,
)

PLATFORMS = [Platform.SELECT, Platform.CONVERSATION]
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)


@dataclass
class DeskPetsData:
    """Runtime data shared by the platforms."""

    entry: ConfigEntry
    active_pet: str = "rocky"
    _listeners: list[Callable[[], None]] = field(default_factory=list)

    def pets(self) -> dict[str, dict[str, Any]]:
        """All pets, including the custom one if it has a prompt."""
        pets = {pid: dict(p) for pid, p in PETS.items()}
        opts = self.entry.options
        prompt = (opts.get(CONF_CUSTOM_PROMPT) or "").strip()
        if prompt:
            pets[CUSTOM_PET_ID] = {
                "name": (opts.get(CONF_CUSTOM_NAME) or "Custom").strip() or "Custom",
                "face": opts.get(CONF_CUSTOM_FACE, "eyes"),
                "color": opts.get(CONF_CUSTOM_COLOR) or "#ffffff",
                "accent": opts.get(CONF_CUSTOM_COLOR) or "#ffffff",
                "wake_word": "",
                "description": "Your own pet.",
                "prompt": prompt,
            }
        return pets

    def pet(self) -> dict[str, Any]:
        """The active pet (falls back to Rocky)."""
        pets = self.pets()
        return pets.get(self.active_pet) or pets["rocky"]

    def system_prompt(self) -> str:
        """Personality plus shared rules for the active pet."""
        rules = self.entry.options.get(CONF_SHARED_RULES) or DEFAULT_SHARED_RULES
        pet = self.pet()
        return (
            "## YOUR CHARACTER (most important: this overrides any earlier instructions "
            "about tone, style or who you are)\n"
            f"{pet['prompt'].strip()}\n\n{rules.strip()}\n\n"
            f"Stay in character as {pet['name']} in every single reply, including short "
            "confirmations after controlling devices. Never describe yourself as a "
            "Home Assistant voice assistant."
        )

    @callback
    def set_pet(self, pet_id: str) -> None:
        """Switch the active pet and tell listeners."""
        if pet_id in self.pets():
            self.active_pet = pet_id
            for cb in list(self._listeners):
                cb()

    @callback
    def add_listener(self, cb: Callable[[], None]) -> Callable[[], None]:
        """Listen for pet changes."""
        self._listeners.append(cb)
        return lambda: self._listeners.remove(cb)


type DeskPetsConfigEntry = ConfigEntry[DeskPetsData]


async def async_setup(hass: HomeAssistant, config: dict) -> bool:
    """Serve the face card once."""
    card = Path(__file__).parent / "frontend" / "desk-pet-card.js"
    await hass.http.async_register_static_paths(
        [StaticPathConfig(CARD_URL, str(card), True)]
    )
    add_extra_js_url(hass, f"{CARD_URL}?v={CARD_VERSION}")
    return True


async def async_setup_entry(hass: HomeAssistant, entry: DeskPetsConfigEntry) -> bool:
    """Set up Desk Pets from a config entry."""
    entry.runtime_data = DeskPetsData(
        entry=entry, active_pet=entry.data.get(CONF_DEFAULT_PET, "rocky")
    )
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    entry.async_on_unload(entry.add_update_listener(_async_reload))
    return True


async def _async_reload(hass: HomeAssistant, entry: DeskPetsConfigEntry) -> None:
    await hass.config_entries.async_reload(entry.entry_id)


async def async_unload_entry(hass: HomeAssistant, entry: DeskPetsConfigEntry) -> bool:
    """Unload a config entry."""
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
