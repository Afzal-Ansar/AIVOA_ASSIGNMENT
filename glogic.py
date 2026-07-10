from langgraph.prebuilt import ToolNode
from langgraph.graph import StateGraph, START, END
from start_ai import AgentState, llm
from tools import tools

# Bind the tools to the LLM
llm_with_tools = llm.bind_tools(tools)

# Node: Let the Groq LLM evaluate the state and pick an action
def call_model(state: AgentState):
    messages = state["messages"]
    response = llm_with_tools.invoke(messages)
    return {"messages": [response]}

# Node: Conditional edge router checking if a tool needs execution
def should_continue(state: AgentState):
    messages = state["messages"]
    last_message = messages[-1]
    if last_message.tool_calls:
        return "tools"
    return END

# Build the StateGraph workflow
workflow = StateGraph(AgentState)

workflow.add_node("agent", call_model)
workflow.add_node("tools", ToolNode(tools))

workflow.add_edge(START, "agent")
workflow.add_conditional_edges("agent", should_continue)
workflow.add_edge("tools", "agent")

# Compile the final graph application
app = workflow.compile()

