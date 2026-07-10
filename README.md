# AI-First Life Sciences CRM - HCP Interaction Log

This repository implements the **HCP Interaction Log Screen** for an AI-first Life Sciences CRM. It is designed to assist pharmaceutical and medical device field representatives in logging, refining, and submitting notes about meetings with Healthcare Professionals (HCPs). 

The application features a dual-interface layout:
- **Left Panel (Structured Form)**: A manual data entry form containing fields for HCP Name, Interaction Type, Date, Time, Attendees, Topics Discussed, and Materials Shared.
- **Right Panel (Conversational AI Assistant)**: A chat interface connected to a LangGraph agent. Reps can describe their meetings in natural language (or simulate voice transcripts) to automatically populate, edit, and save the structured form.

---

## 1. Conceptual Design: Role of the LangGraph Agent

In pharmaceutical sales, field representatives travel frequently between clinics and hospitals. Requiring them to manually fill out long, complex CRM forms after every visit leads to low adoption rates, rushed logs, and poor data quality. 

The **LangGraph Agent** serves as a stateful, interactive assistant that manages the interaction lifecycle. It uses a **Groq-powered LLM** (defaulting to the versatile `llama-3.3-70b-versatile`) to:
1. **Understand Context**: Extract clinical topics, product sentiment, and attendees from natural language descriptions.
2. **State Management**: Persist the conversation history while updating the form fields stored in the agent's graph state.
3. **Execute Tools**: Dynamically call specific python tools to perform actions like populating fields, modifying details, appending materials, or writing to the database.
4. **Reduce Admin Overhead**: Enable reps to type or dictate conversational summaries, while the agent translates them into structured CRM records.

---

## 2. LangGraph Agent Tools Definition

The agent utilizes the following five tools to manage interaction logging:

### 1. `log_interaction` (Mandatory Tool 1)
- **Payload**: Parses parameters like `hcp_name`, `date`, `product` (e.g., *Prodo-X*), `sentiment` (*positive*, *neutral*, *negative*), `materials_shared` (e.g., *efficacy brochure*), `samples_distributed` (e.g., *starter kit*), `outcomes` (e.g., *scheduled follow-up meeting*), and `follow_up_actions`. It also captures `interaction_type`, `time`, `attendees`, and `topics_discussed`.
- **LLM Function**: Uses Groq entity extraction to map unstructured text into these variables, returning them in a JSON payload to update the frontend state.

### 2. `edit_interaction` (Mandatory Tool 2)
- **Role**: Modifies specific fields in the current form when a user points out errors or additions.
- **Payload**: Takes `field_to_update` (e.g., `hcp_name`) and `new_value` (e.g., `Dr. Sarah Jenkins`).
- **Use Case**: Allows rapid correction via chat (e.g., *"Wait, the meeting was actually with Dr. Patel"*).

### 3. `clear_form`
- **Role**: Clears all current form fields.
- **Payload**: Returns a success status indicating that the frontend should reset the form state.
- **Use Case**: Used when the rep says *"Clear the form"* or *"Start over"* to wipe the workspace.

### 4. `add_materials`
- **Role**: Appends new items to the materials list without overwriting already entered items.
- **Payload**: Takes `new_materials` (a list of strings) and appends them.
- **Use Case**: Handles sentences like: *"Also add the Patient Starter Kit to materials shared."*

### 5. `submit_form`
- **Role**: Finalizes and persists the interaction details to the database.
- **Payload**: Triggers a database write in the backend using the current form state, saving records in the `hcp_interactions` and `interaction_materials` tables.
- **Use Case**: Executed when the user commands *"Save this log"* or *"Submit form"*.

---

## 3. Project Structure

```
assignment-tool/
├── backend/ (Root level python files)
│   ├── main.py            # FastAPI Entrypoint & REST Endpoints
│   ├── start_ai.py        # Groq LLM & LangGraph AgentState Definition
│   ├── glogic.py          # LangGraph StateGraph & Node Workflows
│   ├── tools.py           # Python @tool definitions for sales tasks
│   ├── db.py              # SQLAlchemy DB models (PostgreSQL & SQLite)
│   └── .env.example       # Environment configurations template
│
├── frontend/              # React App Scaffolding (Vite + Redux + Vanilla CSS)
│   ├── src/
│   │   ├── store/
│   │   │   └── index.js   # Redux store & Async Thunks (Axios calls)
│   │   ├── App.jsx        # Dual-pane UI Component (Form + Chat + DB History)
│   │   ├── App.css        # (Unused default styling)
│   │   ├── index.css      # Premium custom Vanilla CSS stylesheet
│   │   └── main.jsx       # React DOM compiler wrapped in Redux Provider
│   ├── package.json       # Frontend dependencies (lucide-react, redux, axios)
│   └── vite.config.js     # Dev server configs
│
├── requirements.txt       # Backend dependencies (fastapi, langgraph, groq)
└── hcp_crm.db             # Local SQLite database (auto-created on startup)
```

---

## 4. How to Run

### Prerequisite 1: Set up the Backend

1. **Activate Python Virtual Environment & Install Dependencies**:
   ```bash
   # Navigate to assignment-tool root directory
   python3 -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt
   ```

2. **Configure Environment Variables**:
   Create a `.env` file in the root directory and add your Groq API key:
   ```env
   GEN_AI=gsk_your_groq_api_key_here
   ```
   *Note: If no PostgreSQL variables are defined, the backend automatically creates and connects to a local SQLite database (`hcp_crm.db`). To connect to your local PostgreSQL server instead, define your credentials:*
   ```env
   PG_PASSWORD=your_postgres_password
   ```

3. **Start the FastAPI Server**:
   ```bash
   # Make sure .venv is active
   python main.py
   ```
   The backend will start on `http://localhost:8000`.

---

### Prerequisite 2: Set up the Frontend

1. **Install Node.js Dependencies**:
   ```bash
   cd frontend
   npm install
   ```

2. **Start the Vite Development Server**:
   ```bash
   npm run dev
   ```
   The UI will be hosted at `http://localhost:5173`. Open this URL in your web browser.

---

## 5. Verification Scenarios to Try

1. **Conversational Logging**:
   - In the **AI Assistant** chat panel on the right, type:
     > *"Met Dr. Sarah Jenkins today, discussed Prodo-X efficacy, sentiment was positive, and shared a patient starter kit. jack was an attendee."*
   - Press **AI Log**.
   - Notice the form fields on the left (HCP Name, Date, Attendees, Topics, Materials Shared) automatically populate!
2. **Voice Note Dictation (High-Fidelity Simulation)**:
   - Click the link **🎙️ Summarize from Voice Note (Requires Consent)** below the topics text area.
   - Watch the recording indicator count down, stop, transcribe the audio, and trigger the agent.
   - The form will update automatically based on the simulated dictation details.
3. **Conversational Correction**:
   - In the chat, type:
     > *"Actually, the meeting was with Dr. Amit Patel"*
   - Watch the **HCP Name** input field on the left change to "Dr. Amit Patel" while leaving other fields intact.
4. **Materials Management**:
   - Click the **Search/Add** button under Materials Shared to search and select promotional materials or starter packs.
   - You can also type *"also add Prodo-X Efficacy Brochure to materials"* in the AI chat box to append it.
5. **Form Submission & DB Verification**:
   - Click **Log Interaction** on the form, or type *"submit this log"* in the AI chat.
   - The form will clear, and the record will be saved to the database.
   - Scroll down to the **Logged Interactions Database** panel at the bottom to inspect the saved database row in real-time, complete with sentiment markers!
