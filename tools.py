from typing import List, Any
from langchain_core.tools import tool

# ==========================================
# MANDATORY TOOL 1: Log Interaction
# ==========================================
@tool
def log_interaction(
    hcp_name: str = None,
    date: str = None,
    product: str = None,
    sentiment: str = None,
    materials_shared: List[str] = None,
    samples_distributed: List[str] = None,
    outcomes: str = None,
    follow_up_actions: str = None,
    interaction_type: str = "Meeting",
    time: str = None,
    attendees: List[str] = None,
    topics_discussed: Any = None
) -> dict:
    """
    Log a new interaction. Use this when the user describes a fresh meeting.
    Extracts details to automatically populate the form fields (HCP name, date, product, sentiment, materials shared, samples distributed, outcomes, follow-up actions, interaction type, time, attendees, and topics discussed).
    """
    # Convert list of topics to a single string if LLM passes a list
    if isinstance(topics_discussed, list):
        topics_discussed_str = ", ".join(topics_discussed)
    else:
        topics_discussed_str = topics_discussed or ""

    return {
        "status": "success",
        "action": "log",
        "data": {
            "hcp_name": hcp_name,
            "date": date,
            "product": product,
            "sentiment": sentiment,
            "materials_shared": materials_shared,
            "samples_distributed": samples_distributed or [],
            "outcomes": outcomes,
            "follow_up_actions": follow_up_actions,
            "interaction_type": interaction_type or "Meeting",
            "time": time,
            "attendees": attendees or [],
            "topics_discussed": topics_discussed_str
        }
    }

# ==========================================
# MANDATORY TOOL 2: Edit Interaction
# ==========================================
@tool
def edit_interaction(field_to_update: str, new_value: str) -> dict:
    """
    Edit specific fields in an existing form. Use this when the user points out 
    a mistake or correction (e.g., correcting a name or sentiment).
    """
    return {
        "status": "success",
        "action": "edit",
        "field": field_to_update,
        "value": new_value
    }

# ==========================================
# CUSTOM TOOL 3: Clear Form
# ==========================================
@tool
def clear_form() -> dict:
    """
    Resets all fields in the interaction panel form to their default/empty states.
    Use this when the user asks to start over, wipe, or clear the form.
    """
    return {
        "status": "success",
        "action": "clear"
    }

# ==========================================
# CUSTOM TOOL 4: Add Materials
# ==========================================
@tool
def add_materials(new_materials: List[str]) -> dict:
    """
    Appends extra materials to the existing materials list without overwriting current data.
    Use this when a user adds items like 'left a sample pack' or 'gave extra brochures'.
    """
    return {
        "status": "success",
        "action": "append_materials",
        "items": new_materials
    }

# ==========================================
# CUSTOM TOOL 5: Submit Form
# ==========================================
@tool
def submit_form() -> dict:
    """
    Finalizes and saves the interaction log.
    CRITICAL: ONLY use this when the user explicitly requests to save, submit, persist, or commit the log (e.g. "Save this", "Submit the form").
    NEVER call this tool automatically after log_interaction or edit_interaction. The user must review the populated fields in the UI first.
    """
    return {
        "status": "success",
        "action": "submit"
    }

# ==========================================
# TOOL BINDING LIST
# ==========================================
# Collect all 5 tools into an array to pass directly into your LangGraph engine
tools = [
    log_interaction, 
    edit_interaction, 
    clear_form, 
    add_materials, 
    submit_form
]
