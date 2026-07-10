import React, { useState, useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  updateField,
  resetForm,
  addMaterial,
  removeMaterial,
  addSample,
  removeSample,
  loadFormState,
  sendMessage,
  submitForm,
  fetchInteractionsHistory,
  addChatMessage
} from './store';
import { 
  Search, 
  Calendar, 
  Clock, 
  Users, 
  MessageSquare, 
  FileText, 
  Mic, 
  Check, 
  Trash2, 
  Send,
  Plus,
  Database,
  RefreshCw,
  X,
  ChevronDown,
  ChevronRight
} from 'lucide-react';
import axios from 'axios';

const API_BASE = 'http://localhost:8000/api';

function App() {
  const dispatch = useDispatch();
  
  // Redux State
  const form = useSelector((state) => state.crm.form);
  const chat = useSelector((state) => state.crm.chat);
  const interactionsHistory = useSelector((state) => state.crm.interactionsHistory);

  // Local Component States
  const [chatInput, setChatInput] = useState('');
  const [hcpSearch, setHcpSearch] = useState('');
  const [hcpSuggestions, setHcpSuggestions] = useState([]);
  const [showHcpDropdown, setShowHcpDropdown] = useState(false);
  const [attendeeInput, setAttendeeInput] = useState('');
  const [showMaterialsModal, setShowMaterialsModal] = useState(false);
  const [materialsSearch, setMaterialsSearch] = useState('');
  const [showSamplesModal, setShowSamplesModal] = useState(false);
  const [samplesSearch, setSamplesSearch] = useState('');
  const [allMockMaterials, setAllMockMaterials] = useState([]);
  const [allMockSamples, setAllMockSamples] = useState([]);
  const [allMockHcpList, setAllMockHcpList] = useState([]);
  const [activeMobileTab, setActiveMobileTab] = useState('form');
  const [expandedCards, setExpandedCards] = useState({});

  const toggleCardExpand = (id) => {
    setExpandedCards(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };
  
  // Voice Recording simulation state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const recordingTimer = useRef(null);

  // Scroll ref for chat
  const chatEndRef = useRef(null);

  // Fetch autocomplete items from FastAPI
  useEffect(() => {
    // Fetch HCPs
    axios.get(`${API_BASE}/hcps`)
      .then(res => {
        setAllMockHcpList(res.data);
        setHcpSuggestions(res.data);
      })
      .catch(err => console.error("Failed to fetch HCPs:", err));

    // Fetch Materials
    axios.get(`${API_BASE}/materials`)
      .then(res => setAllMockMaterials(res.data))
      .catch(err => console.error("Failed to fetch materials:", err));

    // Fetch Samples
    axios.get(`${API_BASE}/samples`)
      .then(res => setAllMockSamples(res.data))
      .catch(err => console.error("Failed to fetch samples:", err));
      
    // Fetch History
    dispatch(fetchInteractionsHistory());
  }, [dispatch]);

  // Sync manual input HCP Search with Redux store value if it updates from AI
  useEffect(() => {
    setHcpSearch(form.hcpName);
  }, [form.hcpName]);

  // Scroll to bottom of chat when messages change
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chat.messages, chat.loading]);

  // HCP autocomplete filtering
  const handleHcpSearchChange = (e) => {
    const value = e.target.value;
    setHcpSearch(value);
    dispatch(updateField({ field: 'hcpName', value }));

    if (value.trim().length > 0) {
      const filtered = allMockHcpList.filter(hcp =>
        hcp.name.toLowerCase().includes(value.toLowerCase()) ||
        hcp.specialty.toLowerCase().includes(value.toLowerCase())
      );
      setHcpSuggestions(filtered);
      setShowHcpDropdown(true);
    } else {
      setHcpSuggestions(allMockHcpList);
      setShowHcpDropdown(true);
    }
  };

  const selectHcp = (hcp) => {
    dispatch(updateField({ field: 'hcpName', value: hcp.name }));
    setHcpSearch(hcp.name);
    setShowHcpDropdown(false);
    
    // Automatically add specialty/workplace info to topics or tags if helpful
    dispatch(addChatMessage({
      sender: 'ai',
      text: `Selected HCP ${hcp.name} (${hcp.specialty}) at ${hcp.workplace}.`
    }));
  };

  // Attendee pill management
  const handleAttendeeKeyDown = (e) => {
    if (e.key === 'Enter' && attendeeInput.trim().length > 0) {
      e.preventDefault();
      const updated = [...form.attendees, attendeeInput.trim()];
      dispatch(updateField({ field: 'attendees', value: updated }));
      setAttendeeInput('');
    }
  };

  const removeAttendee = (indexToRemove) => {
    const updated = form.attendees.filter((_, idx) => idx !== indexToRemove);
    dispatch(updateField({ field: 'attendees', value: updated }));
  };

  // Materials Modal search
  const filteredMaterials = allMockMaterials.filter(mat =>
    mat.toLowerCase().includes(materialsSearch.toLowerCase())
  );

  // Chat Send message
  const handleChatSubmit = (e) => {
    e.preventDefault();
    if (!chatInput.trim() || chat.loading) return;

    const messageToSend = chatInput.trim();
    setChatInput('');
    
    dispatch(sendMessage(messageToSend))
      .unwrap()
      .then(() => {
        // Refresh database history log
        dispatch(fetchInteractionsHistory());
      });
  };

  // Voice Note Simulation
  const handleVoiceNoteClick = () => {
    if (isRecording) {
      // Stop recording
      clearInterval(recordingTimer.current);
      setIsRecording(false);
      
      // Simulate transcribed text injected into the AI chat box
      const mockTranscript = "Met Dr. Sarah Jenkins today, discussed the positive response on Prodo-X efficacy, and gave her a Prodo-X Patient Starter Kit. Attendees: Dr. Jenkins and Medical Assistant Jack. Date is today.";
      
      dispatch(addChatMessage({
        sender: 'user',
        text: `[🎙️ Voice Note Transcription]: "${mockTranscript}"`
      }));

      // Immediately run the AI agent with the transcribed text to auto-fill form
      dispatch(sendMessage(mockTranscript))
        .unwrap()
        .then(() => {
          dispatch(fetchInteractionsHistory());
        });
    } else {
      // Start recording simulation
      setIsRecording(true);
      setRecordingSeconds(0);
      recordingTimer.current = setInterval(() => {
        setRecordingSeconds(prev => {
          if (prev >= 3) {
            clearInterval(recordingTimer.current);
            return 3;
          }
          return prev + 1;
        });
      }, 1000);

      // Auto stop after 4 seconds
      setTimeout(() => {
        if (isRecording) {
          handleVoiceNoteClick();
        }
      }, 4000);
    }
  };

  // Manual Form Submission
  const handleManualSubmit = () => {
    if (!form.hcpName) {
      alert("Please specify an HCP Name before submitting.");
      return;
    }
    dispatch(submitForm())
      .unwrap()
      .then(() => {
        alert("HCP Interaction successfully saved to the database!");
        dispatch(fetchInteractionsHistory());
      })
      .catch(err => {
        alert("Failed to submit form: " + err);
      });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' }}>
      {/* Header */}
      <header className="crm-header">
        <h1>
          <span>💊</span> LifeSciences CRM - HCP Module
        </h1>
        <div className="api-status">
          <div className="status-dot"></div>
          Backend connected (FastAPI)
        </div>
      </header>

      {/* Mobile Tabs Switcher */}
      <div className="mobile-tabs">
        <button 
          type="button"
          className={`mobile-tab-btn ${activeMobileTab === 'form' ? 'active' : ''}`}
          onClick={() => setActiveMobileTab('form')}
        >
          📝 Form View
        </button>
        <button 
          type="button"
          className={`mobile-tab-btn ${activeMobileTab === 'chat' ? 'active' : ''}`}
          onClick={() => setActiveMobileTab('chat')}
        >
          🤖 AI Assistant
        </button>
      </div>

      {/* Main Split Grid */}
      <div className={`crm-container ${activeMobileTab === 'form' ? 'show-form' : 'show-chat'}`}>
        
        {/* Left Side: Structured Form */}
        <div className="crm-panel form-panel">
          <div className="panel-title-large">Log HCP Interaction</div>
          
          <div className="section-divider">Interaction Details</div>
          
          <div className="form-grid">
            {/* HCP Name Autocomplete */}
            <div className="form-group">
              <label>HCP Name</label>
              <div className="input-wrapper">
                <input
                  type="text"
                  placeholder="Search or select HCP..."
                  value={hcpSearch}
                  onChange={handleHcpSearchChange}
                  onFocus={() => setShowHcpDropdown(true)}
                  onBlur={() => setTimeout(() => setShowHcpDropdown(false), 200)}
                />
                <Search className="input-icon" />
              </div>
              
              {showHcpDropdown && hcpSuggestions.length > 0 && (
                <div className="autocomplete-dropdown">
                  {hcpSuggestions.map((hcp) => (
                    <div 
                      key={hcp.id} 
                      className="autocomplete-item"
                      onMouseDown={() => selectHcp(hcp)}
                    >
                      <span className="autocomplete-item-name">{hcp.name}</span>
                      <span className="autocomplete-item-desc">{hcp.specialty} — {hcp.workplace}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Interaction Type */}
            <div className="form-group">
              <label>Interaction Type</label>
              <select
                value={form.interactionType}
                onChange={(e) => dispatch(updateField({ field: 'interactionType', value: e.target.value }))}
              >
                <option value="Meeting">Meeting</option>
                <option value="Email">Email</option>
                <option value="Phone Call">Phone Call</option>
                <option value="Video Conference">Video Conference</option>
                <option value="Lunch & Learn">Lunch & Learn</option>
              </select>
            </div>

            {/* Date */}
            <div className="form-group">
              <label>Date</label>
              <div className="input-wrapper">
                <input
                  type="text"
                  placeholder="MM/DD/YYYY"
                  value={form.date}
                  onChange={(e) => dispatch(updateField({ field: 'date', value: e.target.value }))}
                />
                <Calendar className="input-icon" />
              </div>
            </div>

            {/* Time */}
            <div className="form-group">
              <label>Time</label>
              <div className="input-wrapper">
                <input
                  type="text"
                  placeholder="HH:MM AM/PM"
                  value={form.time}
                  onChange={(e) => dispatch(updateField({ field: 'time', value: e.target.value }))}
                />
                <Clock className="input-icon" />
              </div>
            </div>

            {/* Attendees */}
            <div className="form-group form-group-full">
              <label>Attendees</label>
              <div className="input-wrapper" style={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch' }}>
                <input
                  type="text"
                  placeholder="Enter names or search..."
                  value={attendeeInput}
                  onChange={(e) => setAttendeeInput(e.target.value)}
                  onKeyDown={handleAttendeeKeyDown}
                />
                <Users className="input-icon" style={{ top: '12px' }} />
                
                {form.attendees.length > 0 && (
                  <div className="materials-list" style={{ marginTop: '0.75rem', marginBottom: 0 }}>
                    {form.attendees.map((attendee, index) => (
                      <span key={index} className="material-chip" style={{ backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1' }}>
                        {attendee}
                        <button type="button" onClick={() => removeAttendee(index)}><X size={12} /></button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Topics Discussed */}
            <div className="form-group form-group-full">
              <label>Topics Discussed</label>
              <textarea
                placeholder="Enter key discussion points..."
                value={form.topicsDiscussed}
                onChange={(e) => dispatch(updateField({ field: 'topicsDiscussed', value: e.target.value }))}
              />
            </div>
          </div>

          {/* Voice note simulation link */}
          <div className="voice-note-container">
            <button 
              type="button" 
              className={`voice-note-btn ${isRecording ? 'recording' : ''}`}
              onClick={handleVoiceNoteClick}
            >
              <Mic size={16} />
              {isRecording 
                ? `Recording Voice Note... (Click to stop) [00:0${recordingSeconds}]` 
                : 'Summarize from Voice Note (Requires Consent)'
              }
            </button>
          </div>

          {/* Materials shared */}
          <div className="section-divider">Materials Shared / Samples Distributed</div>
          <div className="materials-section">
            <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>Materials Shared</label>
            
            {form.materialsShared.length > 0 ? (
              <div className="materials-list">
                {form.materialsShared.map((item, index) => (
                  <span key={index} className="material-chip">
                    {item}
                    <button type="button" onClick={() => dispatch(removeMaterial(item))}>
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <div className="empty-materials">No materials added.</div>
            )}

            <div className="materials-actions">
              <button 
                type="button" 
                className="search-add-btn"
                onClick={() => setShowMaterialsModal(true)}
              >
                <Search size={14} />
                Search/Add
              </button>
            </div>
          </div>

          {/* Samples Distributed */}
          <div className="materials-section" style={{ marginTop: '1.25rem' }}>
            <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>Samples Distributed</label>
            
            {form.samplesDistributed && form.samplesDistributed.length > 0 ? (
              <div className="materials-list">
                {form.samplesDistributed.map((item, index) => (
                  <span key={index} className="material-chip" style={{ backgroundColor: '#f0fdf4', color: '#166534', borderColor: '#bbf7d0' }}>
                    {item}
                    <button type="button" onClick={() => dispatch(removeSample(item))}>
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <div className="empty-materials">No samples added.</div>
            )}

            <div className="materials-actions">
              <button 
                type="button" 
                className="search-add-btn"
                onClick={() => setShowSamplesModal(true)}
              >
                <Plus size={14} />
                Add Sample
              </button>
            </div>
          </div>

          {/* Observed/Inferred HCP Sentiment */}
          <div className="section-divider" style={{ marginTop: '1.5rem' }}>Observed/Inferred HCP Sentiment</div>
          <div className="form-group" style={{ marginBottom: '1.25rem' }}>
            <div style={{ display: 'flex', gap: '2rem', alignItems: 'center', marginTop: '0.25rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 500, cursor: 'pointer' }}>
                <input
                  type="radio"
                  name="sentiment"
                  value="positive"
                  checked={form.sentiment?.toLowerCase() === 'positive'}
                  onChange={() => dispatch(updateField({ field: 'sentiment', value: 'positive' }))}
                  style={{ width: 'auto', margin: 0 }}
                />
                <span style={{ fontSize: '1.2rem' }}>🙂</span> Positive
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 500, cursor: 'pointer' }}>
                <input
                  type="radio"
                  name="sentiment"
                  value="neutral"
                  checked={form.sentiment?.toLowerCase() === 'neutral'}
                  onChange={() => dispatch(updateField({ field: 'sentiment', value: 'neutral' }))}
                  style={{ width: 'auto', margin: 0 }}
                />
                <span style={{ fontSize: '1.2rem' }}>😐</span> Neutral
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 500, cursor: 'pointer' }}>
                <input
                  type="radio"
                  name="sentiment"
                  value="negative"
                  checked={form.sentiment?.toLowerCase() === 'negative'}
                  onChange={() => dispatch(updateField({ field: 'sentiment', value: 'negative' }))}
                  style={{ width: 'auto', margin: 0 }}
                />
                <span style={{ fontSize: '1.2rem' }}>🙁</span> Negative
              </label>
            </div>
          </div>

          {/* Outcomes */}
          <div className="section-divider" style={{ marginTop: '1.5rem' }}>Outcomes</div>
          <div className="form-group form-group-full" style={{ marginBottom: '1.25rem' }}>
            <textarea
              placeholder="Key outcomes or agreements..."
              value={form.outcomes || ''}
              onChange={(e) => dispatch(updateField({ field: 'outcomes', value: e.target.value }))}
            />
          </div>

          {/* Follow-up Actions */}
          <div className="section-divider" style={{ marginTop: '1.5rem' }}>Follow-up Actions</div>
          <div className="form-group form-group-full" style={{ marginBottom: '1.25rem' }}>
            <textarea
              placeholder="Enter follow-up actions..."
              value={form.followUpActions || ''}
              onChange={(e) => dispatch(updateField({ field: 'followUpActions', value: e.target.value }))}
            />
          </div>

          {/* Action Buttons */}
          <div className="form-actions-bottom">
            <button 
              type="button" 
              className="btn-secondary"
              onClick={() => dispatch(resetForm())}
            >
              Reset Form
            </button>
            <button 
              type="button" 
              className="btn-primary"
              onClick={handleManualSubmit}
            >
              <Check size={16} />
              Log Interaction
            </button>
          </div>

          {/* Bottom Panel: Database Log View */}
          <section className="history-section">
            <div className="history-title">
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Database size={18} />
                Logged Database Interactions ({interactionsHistory.length})
              </span>
              <button 
                type="button" 
                className="search-add-btn" 
                style={{ padding: '0.3rem 0.6rem' }}
                onClick={() => dispatch(fetchInteractionsHistory())}
              >
                <RefreshCw size={12} />
                Refresh
              </button>
            </div>

            {interactionsHistory.length > 0 ? (
              <div className="history-grid">
                {interactionsHistory.map((item) => {
                  const isExpanded = !!expandedCards[item.id];
                  const sentimentEmoji = 
                    item.sentiment?.toLowerCase() === 'positive' ? '🙂' : 
                    item.sentiment?.toLowerCase() === 'negative' ? '🙁' : '😐';

                  return (
                    <div key={item.id} className="history-card">
                      {/* Left Sentiment Stripe */}
                      <div 
                        className={`sentiment-badge ${
                          item.sentiment === 'positive' ? 'positive' : 
                          item.sentiment === 'negative' ? 'negative' : 'neutral'
                        }`}
                        title={`Sentiment: ${item.sentiment || 'neutral'}`}
                      ></div>

                      {/* Clickable Header Bar (stretching full width) */}
                      <div className="history-card-bar" onClick={() => toggleCardExpand(item.id)}>
                        <div className="history-card-bar-left">
                          {isExpanded ? <ChevronDown size={16} color="var(--text-muted)" /> : <ChevronRight size={16} color="var(--text-muted)" />}
                          <span className="history-card-name">{item.hcp_name}</span>
                          <span className="history-card-type">{item.interaction_type}</span>
                        </div>
                        <div className="history-card-bar-right">
                          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>📅 {item.date || 'N/A'}</span>
                          <span style={{ fontSize: '1.1rem' }} title={`Sentiment: ${item.sentiment || 'neutral'}`}>{sentimentEmoji}</span>
                        </div>
                      </div>

                      {/* Expandable Details Container */}
                      {isExpanded && (
                        <div className="history-card-details">
                          <div className="history-card-meta" style={{ marginBottom: '0.75rem' }}>
                            <span>⏰ <strong>Time:</strong> {item.time || 'N/A'}</span>
                          </div>

                          {item.topics_discussed && (
                            <div className="history-card-topics" style={{ marginBottom: '0.6rem' }}>
                              <strong>Topics Discussed:</strong> {item.topics_discussed}
                            </div>
                          )}

                          {item.attendees.length > 0 && (
                            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '0.6rem' }}>
                              <strong>Attendees:</strong> {item.attendees.join(', ')}
                            </div>
                          )}

                          {item.materials_shared.length > 0 && (
                            <div className="history-card-materials" style={{ marginBottom: '0.6rem' }}>
                              <strong>Materials Shared:</strong> {item.materials_shared.map((mat, idx) => (
                                <span key={idx} className="history-card-chip">{mat}</span>
                              ))}
                            </div>
                          )}

                          {item.samples_distributed && item.samples_distributed.length > 0 && (
                            <div className="history-card-materials" style={{ marginBottom: '0.6rem' }}>
                              <strong>Samples Distributed:</strong> {item.samples_distributed.map((smp, idx) => (
                                <span key={idx} className="history-card-chip" style={{ backgroundColor: '#f0fdf4', color: '#166534' }}>{smp}</span>
                              ))}
                            </div>
                          )}

                          {item.outcomes && (
                            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '0.4rem' }}>
                              <strong>Outcomes:</strong> {item.outcomes}
                            </div>
                          )}

                          {item.follow_up_actions && (
                            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '0.4rem' }}>
                              <strong>Follow-up Actions:</strong> {item.follow_up_actions}
                            </div>
                          )}

                          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem', borderTop: '1px solid #f1f5f9', paddingTop: '0.75rem' }}>
                            <button
                              type="button"
                              className="search-add-btn"
                              style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                              onClick={() => {
                                dispatch(loadFormState(item));
                                setActiveMobileTab('form');
                              }}
                            >
                              ✏️ Load into Form
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div style={{ fontSize: '0.85rem', color: 'var(--text-light)', textAlign: 'center', padding: '1.5rem 0', fontStyle: 'italic' }}>
                No interactions logged in the database yet. Write details in the AI assistant on the right or submit the form on the left.
              </div>
            )}
          </section>
        </div>

        {/* Right Side: AI Assistant Chat */}
        <div className="crm-panel chat-panel">
          <div className="chat-header">
            <div className="ai-avatar">🤖</div>
            <div className="chat-header-info">
              <span className="chat-header-title">AI Assistant</span>
              <span className="chat-header-subtitle">Log Interaction details here via chat</span>
            </div>
          </div>

          {/* Chat Messages */}
          <div className="chat-messages">
            {chat.messages.map((msg) => (
              <div key={msg.id} className={`chat-bubble ${msg.sender}`}>
                {msg.text}
              </div>
            ))}
            
            {chat.loading && (
              <div className="chat-loading-bubble">
                <span className="loading-dot"></span>
                <span className="loading-dot"></span>
                <span className="loading-dot"></span>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Chat Input */}
          <form className="chat-input-bar" onSubmit={handleChatSubmit}>
            <textarea
              className="chat-textarea"
              placeholder="Describe Interaction..."
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleChatSubmit(e);
                }
              }}
            />
            <button 
              type="submit" 
              className="chat-send-btn" 
              disabled={!chatInput.trim() || chat.loading}
            >
              <span className="send-btn-title">AI</span>
              <span className="send-btn-subtitle">Log</span>
            </button>
          </form>
        </div>

      </div>

      {/* Materials Search/Add Modal */}
      {showMaterialsModal && (
        <div className="modal-overlay" onClick={() => setShowMaterialsModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Search &amp; Add Materials</h3>
              <button 
                type="button" 
                className="modal-close"
                onClick={() => setShowMaterialsModal(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="form-group" style={{ marginBottom: '1rem' }}>
              <div className="input-wrapper">
                <input 
                  type="text" 
                  placeholder="Search materials or products..." 
                  value={materialsSearch}
                  onChange={(e) => setMaterialsSearch(e.target.value)}
                  autoFocus
                />
                <Search className="input-icon" />
              </div>
            </div>

            <div className="modal-list">
              {filteredMaterials.map((mat, idx) => {
                const isSelected = form.materialsShared.includes(mat);
                return (
                  <div 
                    key={idx}
                    className={`modal-list-item ${isSelected ? 'selected' : ''}`}
                    onClick={() => {
                      if (isSelected) {
                        dispatch(removeMaterial(mat));
                      } else {
                        dispatch(addMaterial(mat));
                      }
                    }}
                  >
                    <span>{mat}</span>
                    {isSelected ? <Check size={14} color="#007bff" /> : <Plus size={14} />}
                  </div>
                );
              })}
              {filteredMaterials.length === 0 && (
                <div style={{ padding: '1rem', textAlign: 'center', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  No materials match "{materialsSearch}"
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button 
                type="button" 
                className="btn-primary" 
                onClick={() => setShowMaterialsModal(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Samples Search/Add Modal */}
      {showSamplesModal && (
        <div className="modal-overlay" onClick={() => setShowSamplesModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Search &amp; Add Samples</h3>
              <button 
                type="button" 
                className="modal-close"
                onClick={() => setShowSamplesModal(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="form-group" style={{ marginBottom: '1rem' }}>
              <div className="input-wrapper">
                <input 
                  type="text" 
                  placeholder="Search samples..." 
                  value={samplesSearch}
                  onChange={(e) => setSamplesSearch(e.target.value)}
                  autoFocus
                />
                <Search className="input-icon" />
              </div>
            </div>

            <div className="modal-list">
              {allMockSamples.filter(s => s.toLowerCase().includes(samplesSearch.toLowerCase())).map((sample, idx) => {
                const isSelected = form.samplesDistributed.includes(sample);
                return (
                  <div 
                    key={idx}
                    className={`modal-list-item ${isSelected ? 'selected' : ''}`}
                    onClick={() => {
                      if (isSelected) {
                        dispatch(removeSample(sample));
                      } else {
                        dispatch(addSample(sample));
                      }
                    }}
                  >
                    <span>{sample}</span>
                    {isSelected ? <Check size={14} color="#007bff" /> : <Plus size={14} />}
                  </div>
                );
              })}
              {allMockSamples.filter(s => s.toLowerCase().includes(samplesSearch.toLowerCase())).length === 0 && (
                <div style={{ padding: '1rem', textAlign: 'center', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  No samples match "{samplesSearch}"
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button 
                type="button" 
                className="btn-primary" 
                onClick={() => setShowSamplesModal(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
