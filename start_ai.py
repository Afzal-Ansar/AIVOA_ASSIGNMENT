import os
from typing import Annotated, TypedDict, List
from langchain_groq import ChatGroq
from langgraph.graph import StateGraph, START, END
from langgraph.graph.message import add_messages

# Get Groq API key from environment variable GEN_AI or GROQ_API_KEY
api_key = os.environ.get("GEN_AI") or os.environ.get("GROQ_API_KEY") or "EMPTY_API_KEY"

# Get model from environment, defaulting to llama-3.3-70b-versatile
model_name = os.environ.get("GROQ_MODEL", "llama-3.3-70b-versatile")

# Initialize the Groq model
llm = ChatGroq(
    model=model_name,
    temperature=0,
    groq_api_key=api_key
)

# Define the shared state structure for managing your form fields
class AgentState(TypedDict):
    messages: Annotated[list, add_messages]
    hcp_name: str
    date: str
    product: str
    sentiment: str
    materials_shared: List[str]
    samples_distributed: List[str]
    outcomes: str
    follow_up_actions: str
    interaction_type: str
    time: str
    attendees: List[str]
    topics_discussed: str


