"""Active pet picker."""

from __future__ import annotations

from typing import Any

from homeassistant.components.select import SelectEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.helpers.restore_state import RestoreEntity

from . import DeskPetsConfigEntry
from .const import DOMAIN


async def async_setup_entry(
    hass: HomeAssistant,
    entry: DeskPetsConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Add the pet picker."""
    async_add_entities([ActivePetSelect(entry)])


class ActivePetSelect(SelectEntity, RestoreEntity):
    """Choose which pet is active."""

    _attr_has_entity_name = True
    _attr_translation_key = "active_pet"
    _attr_icon = "mdi:paw"

    def __init__(self, entry: DeskPetsConfigEntry) -> None:
        self._data = entry.runtime_data
        self._attr_unique_id = f"{entry.entry_id}_active_pet"
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, entry.entry_id)}, name="Desk Pets", manufacturer="Desk Pets"
        )

    @property
    def options(self) -> list[str]:
        return [p["name"] for p in self._data.pets().values()]

    @property
    def current_option(self) -> str | None:
        return self._data.pet()["name"]

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        pid = self._data.active_pet if self._data.active_pet in self._data.pets() else "rocky"
        pet = self._data.pet()
        return {
            "pet_id": pid,
            "face": pet["face"],
            "color": pet["color"],
            "accent": pet["accent"],
            "wake_word": pet.get("wake_word", ""),
            "description": pet.get("description", ""),
            "pets": {k: {"name": v["name"], "face": v["face"], "color": v["color"], "accent": v["accent"]}
                     for k, v in self._data.pets().items()},
        }

    async def async_added_to_hass(self) -> None:
        await super().async_added_to_hass()
        if (last := await self.async_get_last_state()) is not None:
            pid = (last.attributes or {}).get("pet_id")
            if pid in self._data.pets():
                self._data.active_pet = pid
        self.async_on_remove(self._data.add_listener(self.async_write_ha_state))

    async def async_select_option(self, option: str) -> None:
        for pid, pet in self._data.pets().items():
            if pet["name"] == option:
                self._data.set_pet(pid)
                return
