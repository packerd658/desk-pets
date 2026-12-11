"""Config and options flow for Desk Pets."""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.config_entries import ConfigEntry, ConfigFlow, ConfigFlowResult, OptionsFlow
from homeassistant.core import callback
from homeassistant.helpers import selector

from .const import (
    CONF_BASE_AGENT,
    CONF_CUSTOM_COLOR,
    CONF_CUSTOM_FACE,
    CONF_CUSTOM_NAME,
    CONF_CUSTOM_PROMPT,
    CONF_DEFAULT_PET,
    CONF_SHARED_RULES,
    DEFAULT_SHARED_RULES,
    DOMAIN,
    FACES,
    PETS,
)

PET_SELECTOR = selector.SelectSelector(
    selector.SelectSelectorConfig(
        options=[selector.SelectOptionDict(value=k, label=v["name"]) for k, v in PETS.items()],
        mode=selector.SelectSelectorMode.DROPDOWN,
    )
)
AGENT_SELECTOR = selector.EntitySelector(selector.EntitySelectorConfig(domain="conversation"))
TEXT_MULTI = selector.TextSelector(selector.TextSelectorConfig(multiline=True))


def _check_agent(agent: str | None) -> dict[str, str]:
    if not agent:
        return {CONF_BASE_AGENT: "agent_required"}
    if agent.startswith("conversation.desk_pets"):
        return {CONF_BASE_AGENT: "agent_loop"}
    return {}


class DeskPetsConfigFlow(ConfigFlow, domain=DOMAIN):
    """First-time setup."""

    VERSION = 1

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        errors: dict[str, str] = {}
        if user_input is not None:
            errors = _check_agent(user_input.get(CONF_BASE_AGENT))
            if not errors:
                return self.async_create_entry(title="Desk Pets", data=user_input)

        schema = vol.Schema(
            {
                vol.Required(CONF_BASE_AGENT): AGENT_SELECTOR,
                vol.Required(CONF_DEFAULT_PET, default="rocky"): PET_SELECTOR,
            }
        )
        return self.async_show_form(step_id="user", data_schema=schema, errors=errors)

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        return DeskPetsOptionsFlow()


class DeskPetsOptionsFlow(OptionsFlow):
    """Change the AI agent, shared rules and the custom pet."""

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        errors: dict[str, str] = {}
        if user_input is not None:
            errors = _check_agent(user_input.get(CONF_BASE_AGENT))
            if not errors:
                return self.async_create_entry(data=user_input)

        o = self.config_entry.options
        d = self.config_entry.data
        schema = vol.Schema(
            {
                vol.Required(
                    CONF_BASE_AGENT, default=o.get(CONF_BASE_AGENT, d.get(CONF_BASE_AGENT))
                ): AGENT_SELECTOR,
                vol.Optional(
                    CONF_SHARED_RULES, default=o.get(CONF_SHARED_RULES, DEFAULT_SHARED_RULES)
                ): TEXT_MULTI,
                vol.Optional(CONF_CUSTOM_NAME, default=o.get(CONF_CUSTOM_NAME, "")): str,
                vol.Optional(CONF_CUSTOM_PROMPT, default=o.get(CONF_CUSTOM_PROMPT, "")): TEXT_MULTI,
                vol.Optional(CONF_CUSTOM_FACE, default=o.get(CONF_CUSTOM_FACE, "eyes")): selector.SelectSelector(
                    selector.SelectSelectorConfig(options=FACES, mode=selector.SelectSelectorMode.DROPDOWN)
                ),
                vol.Optional(CONF_CUSTOM_COLOR, default=o.get(CONF_CUSTOM_COLOR, "#ffffff")): str,
            }
        )
        return self.async_show_form(step_id="init", data_schema=schema, errors=errors)
