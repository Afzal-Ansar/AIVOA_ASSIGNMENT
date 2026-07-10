import os
import json
from typing import List, Optional, Dict, Any
from fastapi import FastAPI, Depends, HTTPException, Body
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy.orm import Session
from dotenv import load_dotenv

# Load env variables (e.g. GEN_AI or GROQ_API_KEY)
load_dotenv()

# Set GROQ_API_KEY env variable if GEN_AI is provided
if os.environ.get("GEN_AI") and not os.environ.get("GROQ_API_KEY"):
    os.environ["GROQ_API_KEY"] = os.environ["GEN_AI"]

from db import init_db, get_db, HCPInteraction, InteractionMaterial, InteractionSample
from glogic import app as agent_app
from langchain_core.messages import HumanMessage, AIMessage, ToolMessage, SystemMessage

# Initialize database
init_db()

# Create FastAPI app
app = FastAPI(title="AI-First Life Sciences CRM API")

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Pydantic Schemas
class MessageItem(BaseModel):
    role: str
    content: str

class ChatRequest(BaseModel):
    message: str
    currentState: Dict[str, Any]
    history: List[MessageItem]

class FormSubmitRequest(BaseModel):
    hcp_name: str
    interaction_type: str = "Meeting"
    date: Optional[str] = None
    time: Optional[str] = None
    attendees: List[str] = []
    topics_discussed: Optional[str] = None
    materials_shared: List[str] = []
    samples_distributed: List[str] = []
    sentiment: Optional[str] = None
    product: Optional[str] = None
    outcomes: Optional[str] = None
    follow_up_actions: Optional[str] = None

# Mock Data for Autocomplete
MOCK_HCPS = [
    {"id": "hcp1", "name": "Dr. Sarah Jenkins", "specialty": "Cardiology", "workplace": "Metro Cardiology Group"},
    {"id": "hcp2", "name": "Dr. Amit Patel", "specialty": "Oncology", "workplace": "City Cancer Center"},
    {"id": "hcp3", "name": "Dr. Emily Smith", "specialty": "Neurology", "workplace": "Brain & Spine Institute"},
    {"id": "hcp4", "name": "Dr. James Carter", "specialty": "Pediatrics", "workplace": "Children's Health Clinic"},
    {"id": "hcp5", "name": "Dr. Lisa Wong", "specialty": "Endocrinology", "workplace": "Diabetes & Endocrine Associates"},
]

MOCK_MATERIALS = [
    "Prodo-X Efficacy Brochure",
    "Prodo-X Patient Starter Kit",
    "CardioShield Clinical Trial Reprints",
    "NeuroMax Safety Data Sheet",
    "Diabetes Management Guide 2026",
]

MOCK_SAMPLES = [
    "Prodo-X 10mg Sample Pack",
    "Prodo-X Starter Kit",
    "CardioShield Trial Sample Kit",
    "NeuroMax 5mg Sample Pack",
]

@app.get("/api/samples")
def get_samples():
    return MOCK_SAMPLES

# Helper to save interaction details
def db_save_interaction(db: Session, data: Dict[str, Any]) -> HCPInteraction:
    hcp_name = data.get("hcp_name") or "Unknown HCP"
    interaction_type = data.get("interaction_type") or "Meeting"
    date = data.get("date")
    time = data.get("time")
    
    # Extract details
    attendees_val = data.get("attendees", [])
    if isinstance(attendees_val, list):
        attendees_str = ", ".join(attendees_val)
    else:
        attendees_str = str(attendees_val) if attendees_val else ""
        
    topics = data.get("topics_discussed")
    sentiment = data.get("sentiment")
    product = data.get("product")
    outcomes = data.get("outcomes")
    follow_up_actions = data.get("follow_up_actions")
    
    # Fallback details if not set by agent but can be inferred
    if not topics and product:
        topics = f"Discussed {product} efficacy and usage."
        
    db_interaction = HCPInteraction(
        hcp_name=hcp_name,
        interaction_type=interaction_type,
        date=date,
        time=time,
        attendees=attendees_str,
        topics_discussed=topics,
        sentiment=sentiment,
        product=product,
        outcomes=outcomes,
        follow_up_actions=follow_up_actions
    )
    db.add(db_interaction)
    db.commit()
    db.refresh(db_interaction)
    
    # Save materials shared
    materials = data.get("materials_shared") or []
    for mat in materials:
        db_material = InteractionMaterial(
            interaction_id=db_interaction.id,
            material_name=mat
        )
        db.add(db_material)
        
    # Save samples distributed
    samples = data.get("samples_distributed") or []
    for smp in samples:
        db_sample = InteractionSample(
            interaction_id=db_interaction.id,
            sample_name=smp
        )
        db.add(db_sample)
        
    db.commit()
    return db_interaction

@app.get("/api/hcps")
def get_hcps():
    return MOCK_HCPS

@app.get("/api/materials")
def get_materials():
    return MOCK_MATERIALS

@app.get("/api/interactions")
def get_interactions(db: Session = Depends(get_db)):
    interactions = db.query(HCPInteraction).order_by(HCPInteraction.created_at.desc()).all()
    result = []
    for item in interactions:
        materials = [m.material_name for m in item.materials]
        samples = [s.sample_name for s in item.samples]
        result.append({
            "id": item.id,
            "hcp_name": item.hcp_name,
            "interaction_type": item.interaction_type,
            "date": item.date,
            "time": item.time,
            "attendees": [a.strip() for a in item.attendees.split(",")] if item.attendees else [],
            "topics_discussed": item.topics_discussed,
            "sentiment": item.sentiment,
            "product": item.product,
            "materials_shared": materials,
            "samples_distributed": samples,
            "outcomes": item.outcomes,
            "follow_up_actions": item.follow_up_actions,
            "created_at": item.created_at.isoformat() if item.created_at else None
        })
    return result

@app.post("/api/submit")
def submit_form(req: FormSubmitRequest, db: Session = Depends(get_db)):
    try:
        data = req.dict()
        db_interaction = db_save_interaction(db, data)
        return {
            "status": "success",
            "message": "Form submitted successfully",
            "id": db_interaction.id
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/chat")
def chat_with_agent(req: ChatRequest, db: Session = Depends(get_db)):
    # 1. Build messages history for LangGraph
    # Prepended System Message for entity extraction
    system_instruction = (
        "You are a Life Sciences CRM Assistant. Help the sales representative log interactions with HCPs.\n"
        "Analyze the user's description and extract fields: HCP Name, Date, Interaction Type, Time, Attendees, "
        "Topics Discussed, Materials Shared, Samples Distributed, Observed/Inferred HCP Sentiment (Positive/Neutral/Negative), "
        "Outcomes, and Follow-up Actions.\n"
        "Call the appropriate tool: log_interaction (to populate the form), edit_interaction (to correct a field), "
        "clear_form (to reset), add_materials (to add more materials), or submit_form (to save).\n"
        "If the user is describing a meeting, use log_interaction to extract all details. If the user mentions a follow-up action, outcomes, sentiment, or samples, make sure to extract them and pass them to the tool parameters.\n"
        "CRITICAL 1: NEVER call the submit_form tool automatically when a user describes a meeting or gives updates. Only execute submit_form if the user explicitly asks to 'save', 'submit', 'persist', 'finalize', or 'commit' the form. Your default behavior should be to populate the form fields using log_interaction so the user can review them on their screen.\n"
        "CRITICAL 2: In your text response (ai message content), just respond with a very basic, bulleted summary of what form fields have been updated/set (e.g. '* Updated: HCP Name, Date, Product') instead of a verbose conversational output. Keep it extremely brief and to the point."
    )
    
    messages = [SystemMessage(content=system_instruction)]
    for msg in req.history:
        if msg.role == "user":
            messages.append(HumanMessage(content=msg.content))
        elif msg.role == "assistant":
            messages.append(AIMessage(content=msg.content))
            
    # Add new user message
    messages.append(HumanMessage(content=req.message))
    
    # 2. Extract current state
    curr = req.currentState
    hcp_name = curr.get("hcpName") or curr.get("hcp_name") or ""
    date = curr.get("date") or ""
    product = curr.get("product") or ""
    sentiment = curr.get("sentiment") or ""
    materials_shared = curr.get("materialsShared") or curr.get("materials_shared") or []
    samples_distributed = curr.get("samplesDistributed") or curr.get("samples_distributed") or []
    outcomes = curr.get("outcomes") or ""
    follow_up_actions = curr.get("followUpActions") or curr.get("follow_up_actions") or ""
    interaction_type = curr.get("interactionType") or curr.get("interaction_type") or "Meeting"
    time = curr.get("time") or ""
    attendees = curr.get("attendees") or []
    topics_discussed = curr.get("topicsDiscussed") or curr.get("topics_discussed") or ""
    
    initial_graph_state = {
        "messages": messages,
        "hcp_name": hcp_name,
        "date": date,
        "product": product,
        "sentiment": sentiment,
        "materials_shared": materials_shared,
        "samples_distributed": samples_distributed,
        "outcomes": outcomes,
        "follow_up_actions": follow_up_actions,
        "interaction_type": interaction_type,
        "time": time,
        "attendees": attendees,
        "topics_discussed": topics_discussed
    }
    
    try:
        # Check if Groq API key is present
        if not os.environ.get("GROQ_API_KEY"):
            return {
                "response": "⚠️ Groq API Key is missing. Please set the environment variable GEN_AI or GROQ_API_KEY in the terminal or backend configurations.",
                "tool_actions": [],
                "currentState": curr
            }
            
        # 3. Invoke LangGraph
        result = agent_app.invoke(initial_graph_state)
        
        # 4. Extract outputs
        final_messages = result.get("messages", [])
        ai_response = "I'm not sure how to assist with that. Could you describe your HCP interaction?"
        tool_actions = []
        
        # Find the last assistant message and any executed tool calls
        for msg in reversed(final_messages):
            if msg.type == "ai" and msg.content and ai_response == "I'm not sure how to assist with that. Could you describe your HCP interaction?":
                ai_response = msg.content
            if msg.type == "tool":
                try:
                    tool_data = json.loads(msg.content)
                    tool_actions.append(tool_data)
                except Exception:
                    tool_actions.append({"status": "raw", "content": msg.content})
                    
        # Reverse tool actions to get chronological order of this turn
        tool_actions.reverse()
        
        # Update current state from graph final state
        updated_state = {
            "hcpName": result.get("hcp_name", hcp_name),
            "date": result.get("date", date),
            "product": result.get("product", product),
            "sentiment": result.get("sentiment", sentiment),
            "materialsShared": result.get("materials_shared", materials_shared),
            "samplesDistributed": result.get("samples_distributed", samples_distributed),
            "outcomes": result.get("outcomes", outcomes),
            "followUpActions": result.get("follow_up_actions", follow_up_actions),
            "interactionType": result.get("interaction_type", interaction_type),
            "time": result.get("time", time),
            "attendees": result.get("attendees", attendees),
            "topicsDiscussed": result.get("topics_discussed", topics_discussed)
        }
        
        # Apply tool updates directly to updated_state to ensure correct properties are saved and returned
        for action in tool_actions:
            if action.get("action") == "log":
                data = action.get("data", {})
                if data.get("hcp_name"): updated_state["hcpName"] = data["hcp_name"]
                if data.get("date"): updated_state["date"] = data["date"]
                if data.get("product"): updated_state["product"] = data["product"]
                if data.get("sentiment"): updated_state["sentiment"] = data["sentiment"]
                if data.get("materials_shared"): updated_state["materialsShared"] = data["materials_shared"]
                if data.get("samples_distributed"): updated_state["samplesDistributed"] = data["samples_distributed"]
                if data.get("outcomes"): updated_state["outcomes"] = data["outcomes"]
                if data.get("follow_up_actions"): updated_state["followUpActions"] = data["follow_up_actions"]
                if data.get("interaction_type"): updated_state["interactionType"] = data["interaction_type"]
                if data.get("time"): updated_state["time"] = data["time"]
                if data.get("attendees"): updated_state["attendees"] = data["attendees"]
                if data.get("topics_discussed"): updated_state["topicsDiscussed"] = data["topics_discussed"]
            elif action.get("action") == "edit":
                field = action.get("field")
                val = action.get("value")
                field_map = {
                    "hcp_name": "hcpName", "hcpName": "hcpName",
                    "interaction_type": "interactionType", "interactionType": "interactionType",
                    "date": "date", "time": "time", "attendees": "attendees",
                    "topics_discussed": "topicsDiscussed", "topicsDiscussed": "topicsDiscussed",
                    "materials_shared": "materialsShared", "materialsShared": "materialsShared",
                    "samples_distributed": "samplesDistributed", "samplesDistributed": "samplesDistributed",
                    "outcomes": "outcomes", "follow_up_actions": "followUpActions", "followUpActions": "followUpActions",
                    "product": "product", "sentiment": "sentiment"
                }
                store_field = field_map.get(field)
                if store_field:
                    updated_state[store_field] = val
            elif action.get("action") == "clear":
                updated_state = {
                    "hcpName": "", "date": "", "product": "", "sentiment": "",
                    "materialsShared": [], "samplesDistributed": [], "outcomes": "", "followUpActions": "",
                    "interactionType": "Meeting", "time": "", "attendees": [], "topicsDiscussed": ""
                }
            elif action.get("action") == "append_materials":
                items = action.get("items", [])
                for item in items:
                    if item not in updated_state["materialsShared"]:
                        updated_state["materialsShared"].append(item)
        
        # Check if HCP name or Product name was updated, and propagate the rename to other text/list fields
        old_hcp = curr.get("hcpName") or ""
        new_hcp = updated_state.get("hcpName") or ""
        old_prod = curr.get("product") or ""
        new_prod = updated_state.get("product") or ""
        
        # Helper to perform case-insensitive search and replace
        def replace_occurrences(text_val: Any, old: str, new: str) -> Any:
            if not old or not new or old.lower() == new.lower():
                return text_val
            if isinstance(text_val, str):
                import re
                try:
                    pattern = re.compile(re.escape(old), re.IGNORECASE)
                    text_val = pattern.sub(new, text_val)
                except Exception:
                    pass
            elif isinstance(text_val, list):
                new_list = []
                for item in text_val:
                    if isinstance(item, str):
                        import re
                        try:
                            pattern = re.compile(re.escape(old), re.IGNORECASE)
                            new_list.append(pattern.sub(new, item))
                        except Exception:
                            new_list.append(item)
                    else:
                        new_list.append(item)
                return new_list
            return text_val

        # Propagate HCP name change
        if old_hcp and new_hcp and old_hcp.lower() != new_hcp.lower():
            updated_state["attendees"] = replace_occurrences(updated_state["attendees"], old_hcp, new_hcp)
            updated_state["outcomes"] = replace_occurrences(updated_state["outcomes"], old_hcp, new_hcp)
            updated_state["followUpActions"] = replace_occurrences(updated_state["followUpActions"], old_hcp, new_hcp)
            
            # If old_hcp has "Dr. ", try replacing without prefix as well
            if old_hcp.lower().startswith("dr. "):
                old_hcp_raw = old_hcp[4:].strip()
                new_hcp_raw = new_hcp[4:].strip() if new_hcp.lower().startswith("dr. ") else new_hcp
                if old_hcp_raw and new_hcp_raw:
                    updated_state["attendees"] = replace_occurrences(updated_state["attendees"], old_hcp_raw, new_hcp_raw)
                    updated_state["outcomes"] = replace_occurrences(updated_state["outcomes"], old_hcp_raw, new_hcp_raw)
                    updated_state["followUpActions"] = replace_occurrences(updated_state["followUpActions"], old_hcp_raw, new_hcp_raw)

        # Propagate Product name change
        if old_prod and new_prod and old_prod.lower() != new_prod.lower():
            updated_state["topicsDiscussed"] = replace_occurrences(updated_state["topicsDiscussed"], old_prod, new_prod)
            updated_state["outcomes"] = replace_occurrences(updated_state["outcomes"], old_prod, new_prod)
            updated_state["followUpActions"] = replace_occurrences(updated_state["followUpActions"], old_prod, new_prod)
            updated_state["materialsShared"] = replace_occurrences(updated_state["materialsShared"], old_prod, new_prod)
            updated_state["samplesDistributed"] = replace_occurrences(updated_state["samplesDistributed"], old_prod, new_prod)
        
        # If any tool returned a 'submit' action, persist to database
        has_submit = False
        for action in tool_actions:
            if action.get("action") == "submit":
                has_submit = True
                break
                
        if has_submit:
            # Map graph fields to DB parameters
            db_data = {
                "hcp_name": updated_state["hcpName"],
                "interaction_type": updated_state["interactionType"],
                "date": updated_state["date"],
                "time": updated_state["time"],
                "attendees": updated_state["attendees"],
                "topics_discussed": updated_state["topicsDiscussed"],
                "materials_shared": updated_state["materialsShared"],
                "samples_distributed": updated_state["samplesDistributed"],
                "sentiment": updated_state["sentiment"],
                "product": updated_state["product"],
                "outcomes": updated_state["outcomes"],
                "follow_up_actions": updated_state["followUpActions"]
            }
            db_save_interaction(db, db_data)
            ai_response += " (Form data has been saved successfully to the database!)"
            
        return {
            "response": ai_response,
            "tool_actions": tool_actions,
            "currentState": updated_state
        }
        
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
