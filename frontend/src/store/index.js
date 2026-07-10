import { configureStore, createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';

const getTodayDateString = () => {
  // Returns MM/DD/YYYY to match screenshot "04/19/2025"
  const today = new Date();
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const dd = String(today.getDate()).padStart(2, '0');
  const yyyy = today.getFullYear();
  return `${mm}/${dd}/${yyyy}`;
};

const getCurrentTimeString = () => {
  // Returns HH:MM AM/PM to match screenshot "07:36 PM"
  const today = new Date();
  let hours = today.getHours();
  const minutes = String(today.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12; // the hour '0' should be '12'
  const hoursStr = String(hours).padStart(2, '0');
  return `${hoursStr}:${minutes} ${ampm}`;
};

const API_BASE = 'http://localhost:8000/api';

const initialState = {
  form: {
    hcpName: '',
    interactionType: 'Meeting',
    date: getTodayDateString(),
    time: getCurrentTimeString(),
    attendees: [],
    topicsDiscussed: '',
    materialsShared: [],
    samplesDistributed: [],
    outcomes: '',
    followUpActions: '',
    product: '',
    sentiment: '',
  },
  chat: {
    messages: [
      {
        id: 'initial',
        sender: 'ai',
        text: "Log interaction details here (e.g., 'Met Dr. Smith, discussed Prodo-X efficacy, positive sentiment, shared brochure') or ask for help.",
      }
    ],
    loading: false,
    error: null,
  },
  interactionsHistory: [],
};

// Async Thunks
export const sendMessage = createAsyncThunk(
  'crm/sendMessage',
  async (messageText, { getState, dispatch }) => {
    const state = getState();
    const history = state.crm.chat.messages
      .filter(m => m.id !== 'initial') // exclude introductory text from model history
      .map(m => ({
        role: m.sender === 'user' ? 'user' : 'assistant',
        content: m.text,
      }));

    const currentState = {
      hcpName: state.crm.form.hcpName,
      interactionType: state.crm.form.interactionType,
      date: state.crm.form.date,
      time: state.crm.form.time,
      attendees: state.crm.form.attendees,
      topicsDiscussed: state.crm.form.topicsDiscussed,
      materialsShared: state.crm.form.materialsShared,
      samplesDistributed: state.crm.form.samplesDistributed,
      outcomes: state.crm.form.outcomes,
      followUpActions: state.crm.form.followUpActions,
      product: state.crm.form.product,
      sentiment: state.crm.form.sentiment,
    };

    const response = await axios.post(`${API_BASE}/chat`, {
      message: messageText,
      currentState,
      history,
    });

    return response.data;
  }
);

export const submitForm = createAsyncThunk(
  'crm/submitForm',
  async (_, { getState }) => {
    const state = getState();
    const form = state.crm.form;
    const payload = {
      hcp_name: form.hcpName,
      interaction_type: form.interactionType,
      date: form.date,
      time: form.time,
      attendees: form.attendees,
      topics_discussed: form.topicsDiscussed,
      materials_shared: form.materialsShared,
      samples_distributed: form.samplesDistributed,
      product: form.product,
      sentiment: form.sentiment,
      outcomes: form.outcomes,
      follow_up_actions: form.followUpActions,
    };
    const response = await axios.post(`${API_BASE}/submit`, payload);
    return response.data;
  }
);

export const fetchInteractionsHistory = createAsyncThunk(
  'crm/fetchInteractionsHistory',
  async () => {
    const response = await axios.get(`${API_BASE}/interactions`);
    return response.data;
  }
);

const crmSlice = createSlice({
  name: 'crm',
  initialState,
  reducers: {
    updateField: (state, action) => {
      const { field, value } = action.payload;
      state.form[field] = value;
    },
    resetForm: (state) => {
      state.form = {
        hcpName: '',
        interactionType: 'Meeting',
        date: getTodayDateString(),
        time: getCurrentTimeString(),
        attendees: [],
        topicsDiscussed: '',
        materialsShared: [],
        samplesDistributed: [],
        outcomes: '',
        followUpActions: '',
        product: '',
        sentiment: '',
      };
    },
    addMaterial: (state, action) => {
      const material = action.payload;
      if (!state.form.materialsShared.includes(material)) {
        state.form.materialsShared.push(material);
      }
    },
    removeMaterial: (state, action) => {
      const material = action.payload;
      state.form.materialsShared = state.form.materialsShared.filter(m => m !== material);
    },
    addSample: (state, action) => {
      const sample = action.payload;
      if (!state.form.samplesDistributed.includes(sample)) {
        state.form.samplesDistributed.push(sample);
      }
    },
    removeSample: (state, action) => {
      const sample = action.payload;
      state.form.samplesDistributed = state.form.samplesDistributed.filter(s => s !== sample);
    },
    loadFormState: (state, action) => {
      const data = action.payload;
      state.form = {
        hcpName: data.hcp_name || '',
        interactionType: data.interaction_type || 'Meeting',
        date: data.date || '',
        time: data.time || '',
        attendees: data.attendees || [],
        topicsDiscussed: data.topics_discussed || '',
        materialsShared: data.materials_shared || [],
        samplesDistributed: data.samples_distributed || [],
        outcomes: data.outcomes || '',
        followUpActions: data.follow_up_actions || '',
        product: data.product || '',
        sentiment: data.sentiment || '',
      };
    },
    addChatMessage: (state, action) => {
      const { sender, text } = action.payload;
      state.chat.messages.push({
        id: Date.now().toString(),
        sender,
        text,
      });
    },
  },
  extraReducers: (builder) => {
    builder
      // Chat message sending
      .addCase(sendMessage.pending, (state, action) => {
        state.chat.loading = true;
        state.chat.error = null;
        // Pre-append user message to chat history immediately
        state.chat.messages.push({
          id: `user-${Date.now()}`,
          sender: 'user',
          text: action.meta.arg,
        });
      })
      .addCase(sendMessage.fulfilled, (state, action) => {
        state.chat.loading = false;
        const { response, tool_actions, currentState } = action.payload;
        
        // Append AI response
        state.chat.messages.push({
          id: `ai-${Date.now()}`,
          sender: 'ai',
          text: response,
        });

        // Process tool actions if any to update form fields in UI
        let shouldSyncState = true;
        if (tool_actions && tool_actions.length > 0) {
          tool_actions.forEach((tool) => {
            if (tool.action === 'submit' || tool.action === 'clear') {
              shouldSyncState = false;
            }
            if (tool.action === 'log') {
              const data = tool.data;
              if (data.hcp_name) state.form.hcpName = data.hcp_name;
              if (data.date) state.form.date = data.date;
              if (data.interaction_type) state.form.interactionType = data.interaction_type;
              if (data.time) state.form.time = data.time;
              if (data.attendees) state.form.attendees = data.attendees;
              if (data.topics_discussed) state.form.topicsDiscussed = data.topics_discussed;
              if (data.materials_shared) state.form.materialsShared = data.materials_shared;
              if (data.samples_distributed) state.form.samplesDistributed = data.samples_distributed;
              if (data.outcomes) state.form.outcomes = data.outcomes;
              if (data.follow_up_actions) state.form.followUpActions = data.follow_up_actions;
              if (data.product) state.form.product = data.product;
              if (data.sentiment) state.form.sentiment = data.sentiment;
            } else if (tool.action === 'edit') {
              const fieldMap = {
                'hcp_name': 'hcpName',
                'hcpName': 'hcpName',
                'interaction_type': 'interactionType',
                'interactionType': 'interactionType',
                'date': 'date',
                'time': 'time',
                'attendees': 'attendees',
                'topics_discussed': 'topicsDiscussed',
                'topicsDiscussed': 'topicsDiscussed',
                'materials_shared': 'materialsShared',
                'materialsShared': 'materialsShared',
                'samples_distributed': 'samplesDistributed',
                'samplesDistributed': 'samplesDistributed',
                'outcomes': 'outcomes',
                'follow_up_actions': 'followUpActions',
                'followUpActions': 'followUpActions',
                'product': 'product',
                'sentiment': 'sentiment',
              };
              const storeField = fieldMap[tool.field];
              if (storeField) {
                state.form[storeField] = tool.value;
              }
            } else if (tool.action === 'clear') {
              // Wipes form
              state.form = {
                hcpName: '',
                interactionType: 'Meeting',
                date: getTodayDateString(),
                time: getCurrentTimeString(),
                attendees: [],
                topicsDiscussed: '',
                materialsShared: [],
                samplesDistributed: [],
                outcomes: '',
                followUpActions: '',
                product: '',
                sentiment: '',
              };
            } else if (tool.action === 'append_materials') {
              const items = tool.items || [];
              items.forEach(item => {
                if (!state.form.materialsShared.includes(item)) {
                  state.form.materialsShared.push(item);
                }
              });
            } else if (tool.action === 'submit') {
              // Submit tool resets form upon successful submit
              state.form = {
                hcpName: '',
                interactionType: 'Meeting',
                date: getTodayDateString(),
                time: getCurrentTimeString(),
                attendees: [],
                topicsDiscussed: '',
                materialsShared: [],
                samplesDistributed: [],
                outcomes: '',
                followUpActions: '',
                product: '',
                sentiment: '',
              };
            }
          });
        }

        // Always sync other fields from backend currentState to ensure all corrections propagate
        if (shouldSyncState && currentState) {
          if (currentState.hcpName !== undefined) state.form.hcpName = currentState.hcpName;
          if (currentState.date !== undefined) state.form.date = currentState.date;
          if (currentState.interactionType !== undefined) state.form.interactionType = currentState.interactionType;
          if (currentState.time !== undefined) state.form.time = currentState.time;
          if (currentState.attendees !== undefined) state.form.attendees = currentState.attendees;
          if (currentState.topicsDiscussed !== undefined) state.form.topicsDiscussed = currentState.topicsDiscussed;
          if (currentState.materialsShared !== undefined) state.form.materialsShared = currentState.materialsShared;
          if (currentState.samplesDistributed !== undefined) state.form.samplesDistributed = currentState.samplesDistributed;
          if (currentState.outcomes !== undefined) state.form.outcomes = currentState.outcomes;
          if (currentState.followUpActions !== undefined) state.form.followUpActions = currentState.followUpActions;
          if (currentState.product !== undefined) state.form.product = currentState.product;
          if (currentState.sentiment !== undefined) state.form.sentiment = currentState.sentiment;
        }
      })
      .addCase(sendMessage.rejected, (state, action) => {
        state.chat.loading = false;
        state.chat.error = action.error.message || 'Failed to send message';
        state.chat.messages.push({
          id: `error-${Date.now()}`,
          sender: 'ai',
          text: 'Sorry, I failed to process that request. Please check your backend connection and Groq API key.',
        });
      })
      
      // Form submit action
      .addCase(submitForm.fulfilled, (state) => {
        // Reset form after manual save button click
        state.form = {
          hcpName: '',
          interactionType: 'Meeting',
          date: getTodayDateString(),
          time: getCurrentTimeString(),
          attendees: [],
          topicsDiscussed: '',
          materialsShared: [],
          samplesDistributed: [],
          outcomes: '',
          followUpActions: '',
          product: '',
          sentiment: '',
        };
      })
      
      // History fetch
      .addCase(fetchInteractionsHistory.fulfilled, (state, action) => {
        state.interactionsHistory = action.payload;
      });
  }
});

export const { updateField, resetForm, addMaterial, removeMaterial, addSample, removeSample, loadFormState, addChatMessage } = crmSlice.actions;

export const store = configureStore({
  reducer: {
    crm: crmSlice.reducer,
  },
});
export default store;
