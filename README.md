# Desk Pets for Home Assistant

Switchable desk-pet personalities and faces for Home Assistant Assist.
![The four pets](preview.png)

Pick a pet, and your voice assistant talks like that pet while its face shows on your screens.

| Pet | Face | Personality |
|---|---|---|
| **Rocky** | Big glowing eyes | Cheerful little desk-pet rock who loves snacks and games |
| **Capri** | Neon visor | Rogue AI construct with netrunner attitude |
| **Sprocket** | LED matrix | Retro robot, precise and a bit dramatic about efficiency |
| **Chives** | Warm ivory eyes | Impeccable English butler, calm and quietly brilliant |
| **Mochi** | Squishy blob | Calm, cozy blob, great at bedtime |
| **Custom** | Your choice | Write your own in the options |

## What it adds
- `select.desk_pets_active_pet`: switch pets from a dashboard, automation, or voice.
- `conversation.desk_pets_desk_pet`: a conversation agent that passes each request to **your AI agent** (Ollama, OpenAI, Google, etc.) with the active pet's personality added.
- `custom:desk-pet-card`: one face card that changes to the active pet and reacts to your voice satellite (listening, thinking, talking, asleep). It loads automatically; no resource to add.

## Install
1. Settings → **Marketplace** → **Add from link**, paste `https://github.com/packerd658/desk-pets`, then install **Desk Pets**.
   (Older installs with HACS: ⋮ → Custom repositories → add it as **Integration**. Or copy `custom_components/desk_pets` into `/config/custom_components/` and restart.)
2. A new install from the Marketplace sets up without a restart; updates need one.
3. Settings → Devices & services → Add integration → **Desk Pets**. Pick your AI agent (e.g. your Ollama agent) and a starting pet.
4. Settings → Voice assistants → your Echo Show's assistant → set **Conversation agent** to **Desk Pet**.
   Keep **Prefer handling commands locally** on so simple commands stay fast.

Your AI agent must be an LLM agent (Ollama, OpenAI…). The built-in Home Assistant agent has no personality to change.
If you want the pet to control devices, turn on **Control Home Assistant** (Assist) in your AI agent's own settings.

## Face card
```yaml
type: custom:desk-pet-card
entity: assist_satellite.echo_show_8     # your Show's Assist satellite
full_height: true                        # for a panel view
show_name: true                          # pet name under the face
tap_to_switch: false                     # true = tap the face to cycle pets
mood_entity: input_select.rocky_mood     # optional idle mood
```
Moods for `mood_entity`: idle, happy, excited, curious, sad, alarm, sleepy, bored, hungry, listening.

## Switching pets
- Dashboard: add the **Active pet** entity.
- Automation/script: `select.select_option` on `select.desk_pets_active_pet` with the pet's name.
- Voice: make a script that sets the select and expose it to Assist ("switch to Capri").

## Options
Settings → Devices & services → Desk Pets → Configure:
- change the AI agent
- edit the **rules every pet follows** (short answers, no emoji, home control first, safety)
- add a **custom pet**: name, personality, face (eyes / neon / pixel / blob) and color

## Notes
Rocky's eyes face comes from the Rocky desk-pet app. All faces and personalities here are original.
