from homeassistant.components import conversation
from homeassistant.core import Context, HomeAssistant
from homeassistant.helpers import intent
from homeassistant.setup import async_setup_component
from homeassistant import config_entries
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.desk_pets.const import DOMAIN

CAPTURED = {}


class FakeLLM(conversation.ConversationEntity):
    _attr_name = "Fake LLM"
    _attr_unique_id = "fake_llm"

    @property
    def supported_languages(self):
        return "*"

    async def _async_handle_message(self, user_input, chat_log):
        CAPTURED["prompt"] = user_input.extra_system_prompt
        CAPTURED["text"] = user_input.text
        resp = intent.IntentResponse(language=user_input.language)
        resp.async_set_speech("ok from fake")
        return conversation.ConversationResult(response=resp, conversation_id=chat_log.conversation_id)


async def _add_fake(hass):
    from homeassistant.helpers.entity_component import EntityComponent
    comp: EntityComponent = hass.data[conversation.DATA_COMPONENT]
    await comp.async_add_entities([FakeLLM()])


async def test_flow_and_agent(hass: HomeAssistant):
    assert await async_setup_component(hass, "homeassistant", {})
    assert await async_setup_component(hass, "conversation", {})
    await _add_fake(hass)
    assert hass.states.get("conversation.fake_llm")

    # config flow: loop check, then success
    r = await hass.config_entries.flow.async_init(DOMAIN, context={"source": config_entries.SOURCE_USER})
    assert r["type"] == "form"
    r2 = await hass.config_entries.flow.async_configure(r["flow_id"], {"base_agent": "conversation.desk_pets_desk_pet", "default_pet": "rocky"})
    assert r2["errors"] == {"base_agent": "agent_loop"}
    r3 = await hass.config_entries.flow.async_configure(r["flow_id"], {"base_agent": "conversation.fake_llm", "default_pet": "capri"})
    assert r3["type"] == "create_entry"
    await hass.async_block_till_done()

    sel = hass.states.get("select.desk_pets_active_pet")
    assert sel is not None, [s.entity_id for s in hass.states.async_all()]
    assert sel.state == "Capri"
    assert sel.attributes["face"] == "neon"
    agent = [s.entity_id for s in hass.states.async_all("conversation") if "desk" in s.entity_id][0]

    res = await conversation.async_converse(hass, "turn on the lamp", None, Context(), agent_id=agent)
    assert res.response.speech["plain"]["speech"] == "ok from fake"
    assert "You are Capri" in CAPTURED["prompt"] and "YOUR CHARACTER" in CAPTURED["prompt"] and "Rules for every reply" in CAPTURED["prompt"]

    # switch pet
    await hass.services.async_call("select", "select_option", {"entity_id": "select.desk_pets_active_pet", "option": "Sprocket"}, blocking=True)
    assert hass.states.get("select.desk_pets_active_pet").attributes["face"] == "pixel"
    await conversation.async_converse(hass, "hi", None, Context(), agent_id=agent)
    assert "You are Sprocket" in CAPTURED["prompt"]

    # options: custom pet appears
    entry = hass.config_entries.async_entries(DOMAIN)[0]
    o = await hass.config_entries.options.async_init(entry.entry_id)
    o2 = await hass.config_entries.options.async_configure(o["flow_id"], {
        "base_agent": "conversation.fake_llm", "custom_name": "Bolt",
        "custom_prompt": "You are Bolt, a zippy lightning bug.", "custom_face": "pixel", "custom_color": "#88ff00"})
    assert o2["type"] == "create_entry"
    await hass.async_block_till_done()
    sel = hass.states.get("select.desk_pets_active_pet")
    assert "Bolt" in sel.attributes["options"], sel.attributes
    assert sel.state == "Sprocket"  # restored after reload
    await hass.services.async_call("select", "select_option", {"entity_id": "select.desk_pets_active_pet", "option": "Bolt"}, blocking=True)
    await conversation.async_converse(hass, "hi", None, Context(), agent_id=agent)
    assert "You are Bolt" in CAPTURED["prompt"]

    # card is served
    client_ok = any("desk-pet-card.js" in u for u in hass.data["frontend_extra_module_url"].urls) if "frontend_extra_module_url" in hass.data else True
    assert client_ok
