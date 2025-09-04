import React, { useState, useEffect } from "react";
import { Editor } from "primereact/editor";
import "primereact/resources/themes/saga-blue/theme.css";
import "primereact/resources/primereact.min.css";
import "./App.css";

const UI = () => {
  const [content, setContent] = useState("<p>Type here...</p>");
  const [messages, setMessages] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [selectedText, setSelectedText] = useState("");
  const [toolbarPosition, setToolbarPosition] = useState(null);
  const [showPreview, setShowPreview] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState("");
  const [aiAction, setAiAction] = useState("");
  const [loading, setLoading] = useState(false);
  const [chatResponseToApply, setChatResponseToApply] = useState(null);
  const [previousContent, setPreviousContent] = useState(null);

  const chatWithGroq = async (prompt, editorContent) => {
    setLoading(true);
    try {
      const response = await fetch(
        "https://api.groq.com/openai/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${import.meta.env.VITE_GROK_TOKEN}`,
          },
          body: JSON.stringify({
            model: "meta-llama/llama-4-scout-17b-16e-instruct",
            messages: [{ role: "user", content: `${prompt}\n\nCurrent editor content: ${editorContent}` }],
          }),
        }
      );
      const data = await response.json();
      return data?.choices?.[0]?.message?.content || "No response from AI";
    } catch (err) {
      console.error("Groq API Error:", err);
      return "Error connecting to Groq API.";
    } finally {
      setLoading(false);
    }
  };

  const handleSelection = () => {
    const selection = window.getSelection();
    if (selection.rangeCount > 0 && selection.toString().trim()) {
      const range = selection.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      setSelectedText(selection.toString());
      setToolbarPosition({ top: rect.top - 50, left: rect.left + rect.width / 2 - 100 });
    } else {
      setToolbarPosition(null);
      setSelectedText("");
    }
  };

  const stripHtml = (html) => {
    const temp = document.createElement("div");
    temp.innerHTML = html;
    return temp.textContent || temp.innerText || "";
  };

  const sendChatMessage = async (e) => {
    if (e.key !== "Enter" || !chatInput.trim()) return;

    const userMessage = { role: "user", content: chatInput };
    setMessages((prev) => [...prev, userMessage]);
    setChatInput("");

    const editorContent = selectedText || content || "<p>Type here...</p>";
    const aiResponse = await chatWithGroq(chatInput, editorContent);

    setMessages((prev) => [...prev, { role: "ai", content: aiResponse, canApply: true }]);
    setChatResponseToApply(aiResponse);
  };

  const handleApplyChatResponse = () => {
    if (chatResponseToApply) {
      setAiSuggestion(chatResponseToApply);
      setAiAction("Apply Chat Response");
      setShowPreview(true);
    }
  };

  const handleAIEdit = async (action) => {
    if (!selectedText && !content) return;

    const editorContent = selectedText || stripHtml(content);

    let prompt = "";
    if (action === "Fix grammar in") {
      prompt = `Fix the grammar and spelling of this text. Return only the corrected version:\n\n${editorContent}`;
    } else if (action === "Shorten") {
      prompt = `Shorten this text while keeping the meaning intact. Return only the shortened version:\n\n${editorContent}`;
    } else if (action === "Lengthen") {
      prompt = `Expand and elaborate this text, preserving HTML formatting if present. Return only the improved version:\n\n${editorContent}`;
    } else if (action === "Convert to table") {
      prompt = `Convert this text into a simple table in HTML format:\n\n${editorContent}`;
    }

    const suggestion = await chatWithGroq(prompt, editorContent);
    setAiSuggestion(suggestion.trim());
    setAiAction(action);
    setShowPreview(true);
  };

  const confirmEdit = () => {
    if (!aiSuggestion) return;

    setPreviousContent(content); // Save current content before applying changes
    if (selectedText) {
      const newContent = content.replace(selectedText, aiSuggestion);
      setContent(newContent);
    } else {
      setContent(aiSuggestion);
    }

    setShowPreview(false);
    setToolbarPosition(null);
    setSelectedText("");
    setChatResponseToApply(null);
    setMessages((prev) => [...prev, { role: "ai", content: `Applied ${aiAction}: ${aiSuggestion}` }]);
  };

  const revertEdit = () => {
    if (previousContent) {
      setContent(previousContent);
      setPreviousContent(null);
      setMessages((prev) => [...prev, { role: "ai", content: "Reverted to previous content" }]);
    }
    setShowPreview(false);
    setToolbarPosition(null);
    setSelectedText("");
    setChatResponseToApply(null);
  };

  const cancelEdit = () => {
    setShowPreview(false);
    setToolbarPosition(null);
    setSelectedText("");
    setChatResponseToApply(null);
  };

  useEffect(() => {
    document.addEventListener("selectionchange", handleSelection);
    return () => document.removeEventListener("selectionchange", handleSelection);
  }, []);

  return (
    <div id="root" style={{ fontFamily: "Arial, sans-serif", padding: "20px" }}>
      <h2>AI Live Collaborative Editor</h2>
      <div className="editor-container" style={{ display: "flex", gap: "20px", height: "80vh" }}>
        <div className="editor" style={{ flex: "1" }}>
          <Editor
            value={content}
            onTextChange={(e) => setContent(e.htmlValue || "<p>Type here...</p>")}
            style={{ height: "100%", border: "1px solid #ddd", borderRadius: "6px" }}
          />
        </div>
        <div
          className="chat-sidebar"
          style={{
            flex: "0.4",
            display: "flex",
            flexDirection: "column",
            border: "1px solid #ddd",
            borderRadius: "6px",
            backgroundColor: "#f9f9f9",
          }}
        >
          <div
            className="chat-messages"
            style={{
              flex: "1",
              overflowY: "auto",
              padding: "10px",
              backgroundColor: "#ffffff",
              borderBottom: "1px solid #ddd",
            }}
          >
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`chat-message ${msg.role}`}
                style={{
                  margin: "5px 0",
                  padding: "10px",
                  borderRadius: "5px",
                  backgroundColor: msg.role === "user" ? "#e6f3ff" : "#f0f0f0",
                  color: "#333",
                  fontSize: "16px",
                  lineHeight: "1.5",
                }}
              >
                <strong style={{ color: msg.role === "user" ? "#005f99" : "#006600" }}>
                  {msg.role === "user" ? "You" : "AI"}:
                </strong>{" "}
                <span dangerouslySetInnerHTML={{ __html: msg.content }} />
                {msg.canApply && (
                  <button
                    onClick={handleApplyChatResponse}
                    style={{
                      marginLeft: "10px",
                      padding: "8px 15px",
                      backgroundColor: "#ff6f00",
                      color: "#fff",
                      border: "none",
                      borderRadius: "5px",
                      fontWeight: "bold",
                      fontSize: "14px",
                      cursor: "pointer",
                      boxShadow: "0 2px 4px rgba(0,0,0,0.2)",
                      transition: "background-color 0.2s",
                    }}
                    onMouseOver={(e) => (e.target.style.backgroundColor = "#e65e00")}
                    onMouseOut={(e) => (e.target.style.backgroundColor = "#ff6f00")}
                  >
                    Apply to Editor
                  </button>
                )}
              </div>
            ))}
            {loading && (
              <div
                className="chat-message"
                style={{ margin: "5px 0", padding: "10px", color: "#333", fontSize: "16px" }}
              >
                <strong style={{ color: "#006600" }}>AI:</strong> typing...
              </div>
            )}
          </div>
          <input
            type="text"
            className="chat-input"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            onKeyPress={sendChatMessage}
            placeholder="Ask AI or request edits..."
            style={{
              padding: "10px",
              border: "none",
              borderTop: "1px solid #ddd",
              fontSize: "16px",
              color: "#333",
              backgroundColor: "#fff",
            }}
          />
        </div>
      </div>
      {toolbarPosition && (
        <div
          className="toolbar"
          style={{
            position: "absolute",
            top: toolbarPosition.top,
            left: toolbarPosition.left,
            backgroundColor: "#fff",
            border: "1px solid #ddd",
            padding: "5px",
            borderRadius: "5px",
            boxShadow: "0 2px 5px rgba(0,0,0,0.2)",
          }}
        >
          <button onClick={() => handleAIEdit("Fix grammar in")} style={{ margin: "0 5px", padding: "5px 10px" }}>
            {loading ? "Loading" : "Fix Grammar"}
          </button>
          <button onClick={() => handleAIEdit("Shorten")} style={{ margin: "0 5px", padding: "5px 10px" }}>
            {loading ? "Loading" : "Shorten"}
          </button>
          <button onClick={() => handleAIEdit("Lengthen")} style={{ margin: "0 5px", padding: "5px 10px" }}>
            {loading ? "Loading" : "Lengthen"}
          </button>
          <button onClick={() => handleAIEdit("Convert to table")} style={{ margin: "0 5px", padding: "5px 10px" }}>
            {loading ? "Loading" : "To Table"}
          </button>
        </div>
      )}
      {showPreview && (
        <div
          className="preview-modal"
          style={{
            position: "fixed",
            top: "20%",
            left: "50%",
            transform: "translateX(-50%)",
            backgroundColor: "#fff",
            padding: "20px",
            borderRadius: "8px",
            boxShadow: "0 4px 10px rgba(0,0,0,0.3)",
            width: "80%",
            maxWidth: "800px",
            zIndex: 1000,
          }}
        >
          <h3 style={{ color: "#333" }}>Preview Changes</h3>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
            <div>
              <h4 style={{ color: "#333" }}>Original:</h4>
              <div
                style={{
                  border: "1px solid #ddd",
                  padding: "10px",
                  borderRadius: "5px",
                  backgroundColor: "#f9f9f9",
                  color: "#333",
                  minHeight: "100px",
                }}
                dangerouslySetInnerHTML={{ __html: selectedText || content }}
              />
            </div>
            <div>
              <h4 style={{ color: "#333" }}>AI Suggestion:</h4>
              <div
                style={{
                  border: "1px solid #ddd",
                  padding: "10px",
                  borderRadius: "5px",
                  backgroundColor: "#f9f9f9",
                  color: "#333",
                  minHeight: "100px",
                  whiteSpace: "pre-wrap",
                }}
                dangerouslySetInnerHTML={{ __html: aiSuggestion }}
              />
            </div>
          </div>
          <div style={{ marginTop: "10px", textAlign: "right" }}>
            <button
              className="confirm"
              onClick={confirmEdit}
              style={{
                padding: "8px 15px",
                backgroundColor: "#28a745",
                color: "#fff",
                border: "none",
                borderRadius: "5px",
                marginRight: "10px",
                cursor: "pointer",
              }}
            >
              {loading ? "Loading" : "✅ Accept"}
            </button>
            <button
              className="revert"
              onClick={revertEdit}
              style={{
                padding: "8px 15px",
                backgroundColor: "#ffc107",
                color: "#fff",
                border: "none",
                borderRadius: "5px",
                marginRight: "10px",
                cursor: "pointer",
                fontWeight: "bold",
                boxShadow: "0 2px 4px rgba(0,0,0,0.2)",
                transition: "background-color 0.2s",
              }}
              onMouseOver={(e) => (e.target.style.backgroundColor = "#e0a800")}
              onMouseOut={(e) => (e.target.style.backgroundColor = "#ffc107")}
            >
              🔄 Revert
            </button>
            <button
              className="cancel"
              onClick={cancelEdit}
              style={{
                padding: "8px 15px",
                backgroundColor: "#dc3545",
                color: "#fff",
                border: "none",
                borderRadius: "5px",
                cursor: "pointer",
              }}
            >
              ❌ Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default UI;