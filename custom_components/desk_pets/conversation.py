"""Desk Pet conversation agent: hands each request to your AI agent with the active pet's personality."""

from __future__ import annotations

from typing import Literal

from homeassistant.components import conversation
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import intent
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from . import DeskPetsConfigEntry
from .const import CONF_BASE_AGENT, DOMAIN


async def async_setup_entry(
    hass: HomeAssistant,
    entry: DeskPetsConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Add the Desk Pet agent."""
    async_add_entities([DeskPetAgent(entry)])


class DeskPetAgent(conversation.ConversationEntity):
    """Wraps another (LLM) conversation agent with the active pet's personality."""

    _attr_has_entity_name = True
    _attr_translation_key = "agent"
    _attr_supports_streaming = False

    def __init__(self, entry: DeskPetsConfigEntry) -> None:
        self._entry = entry
        self._data = entry.runtime_data
        self._attr_unique_id = f"{entry.entry_id}_agent"
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, entry.entry_id)}, name="Desk Pets", manufacturer="Desk Pets"
        )

    @property
    def supported_languages(self) -> list[str] | Literal["*"]:
        return "*"

    @property
    def extra_state_attributes(self):
        return {"active_pet": self._data.pet()["name"], "base_agent": self._base_agent}

    @property
    def _base_agent(self) -> str | None:
        return self._entry.options.get(CONF_BASE_AGENT) or self._entry.data.get(CONF_BASE_AGENT)

    async def async_added_to_hass(self) -> None:
        await super().async_added_to_hass()
        self.async_on_remove(self._data.add_listener(self.async_write_ha_state))

    async def async_process(
        self, user_input: conversation.ConversationInput
    ) -> conversation.ConversationResult:
        """Forward to the base agent with the pet's personality as extra system prompt."""
        base = self._base_agent
        if not base or base == self.entity_id:
            return _error(user_input, "Desk Pets has no AI agent set. Pick one in its options.")

        prompt = self._data.system_prompt()
        if user_input.extra_system_prompt:
            prompt = f"{prompt}\n\n{user_input.extra_system_prompt}"

        try:
            return await conversation.async_converse(
                self.hass,
                text=user_input.text,
                conversation_id=user_input.conversation_id,
                context=user_input.context,
                language=user_input.language,
                agent_id=base,
                device_id=user_input.device_id,
                satellite_id=user_input.satellite_id,
                extra_system_prompt=prompt,
            )
        except (ValueError, HomeAssistantError) as err:
            return _error(user_input, f"My brain isn't answering: {err}")


def _error(user_input: conversation.ConversationInput, text: str) -> conversation.ConversationResult:
    response = intent.IntentResponse(language=user_input.language)
    response.async_set_error(intent.IntentResponseErrorCode.UNKNOWN, text)
    return conversation.ConversationResult(
        response=response, conversation_id=user_input.conversation_id
    )
