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

  // Groq API integration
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
            messages: [
              {
                role: "user",
                content: `${prompt}\n\nCurrent editor content: ${editorContent}`,
              },
            ],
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
      setToolbarPosition({
        top: rect.top - 50,
        left: rect.left + rect.width / 2 - 100,
      });
    } else {
      setToolbarPosition(null);
      setSelectedText("");
    }
  };

  const sendChatMessage = async (e) => {
    if (e.key !== "Enter" || !chatInput.trim()) return;

    const userMessage = { role: "user", content: chatInput };
    setMessages((prev) => [...prev, userMessage]);
    setChatInput("");

    // Fetch editor content and send to AI
    const editorContent = selectedText || content || "<p>Type here...</p>";
    const aiResponse = await chatWithGroq(chatInput, editorContent);

    // Show preview for AI-suggested changes
    if (aiResponse.toLowerCase().startsWith("edit:")) {
      setAiSuggestion(aiResponse.slice(5).trim());
      setAiAction("Chat Edit");
      setShowPreview(true);
    } else {
      setMessages((prev) => [...prev, { role: "ai", content: aiResponse }]);
    }
  };
  const stripHtml = (html) => {
    const temp = document.createElement("div");
    temp.innerHTML = html;
    return temp.textContent || temp.innerText || "";
  };

  const handleAIEdit = async (action) => {
    if (!selectedText && !content) return;

    const editorContent = stripHtml(selectedText || content);

    let prompt = "";
    if (action === "Fix grammar in") {
      prompt = `Fix the grammar and spelling of this text. Return only the corrected version without explanations:\n\n${editorContent}`;
    } else if (action === "Shorten") {
      prompt = `Shorten this text while keeping the meaning intact. Return only the shortened version:\n\n${editorContent}`;
    } else if (action === "Lengthen") {
      prompt = `Expand and elaborate this text. Return only the improved version:\n\n${editorContent}`;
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

    // Update editor content based on whether selection exists
    if (selectedText) {
      // Replace only the selected text with the AI suggestion
      const newContent = content.replace(selectedText, aiSuggestion);
      setContent(newContent);
    } else {
      // If no selection, replace entire content with AI suggestion
      setContent(aiSuggestion);
    }

    setShowPreview(false);
    setToolbarPosition(null);
    setSelectedText("");
    setMessages((prev) => [
      ...prev,
      { role: "ai", content: `Applied ${aiAction}: ${aiSuggestion}` },
    ]);
  };

  const cancelEdit = () => {
    setShowPreview(false);
    setToolbarPosition(null);
    setSelectedText("");
  };

  useEffect(() => {
    document.addEventListener("selectionchange", handleSelection);
    return () =>
      document.removeEventListener("selectionchange", handleSelection);
  }, []);

  return (
    <div id="root">
      <h2>AI Live Collaborative Editor</h2>
      <div className="editor-container">
        <div className="editor">
          <Editor
            value={content}
            onTextChange={(e) =>
              setContent(e.htmlValue || "<p>Type here...</p>")
            }
            style={{
              height: "48.5vh",
              border: "1px solid #ddd",
              borderRadius: "6px",
            }}
          />
        </div>
        <div className="chat-sidebar">
          <div className="chat-messages">
            {messages.map((msg, idx) => (
              <div key={idx} className={`chat-message ${msg.role}`}>
                <strong>{msg.role === "user" ? "You" : "AI"}:</strong>{" "}
                <span dangerouslySetInnerHTML={{ __html: msg.content }} />
              </div>
            ))}
            {loading && (
              <div className={`chat-message`} style={{textAlign:"start"}}>
                <strong>{"AI"}:</strong>{" "}
                <span dangerouslySetInnerHTML={{ __html: "typing...." }} />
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
          />
        </div>
      </div>
      {toolbarPosition && (
        <div
          className="toolbar"
          style={{
            top: toolbarPosition.top,
            left: toolbarPosition.left,
          }}
        >
          <button onClick={() => handleAIEdit("Fix grammar in")}>
            Fix Grammar
          </button>
          <button onClick={() => handleAIEdit("Shorten")}>Shorten</button>
          <button onClick={() => handleAIEdit("Lengthen")}>Lengthen</button>
          <button onClick={() => handleAIEdit("Convert to table")}>
            To Table
          </button>
        </div>
      )}
      {showPreview && (
        <div className="preview-modal">
          <h3>Preview Changes</h3>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "10px",
            }}
          >
            <div>
              <h4>Original:</h4>
              <div
                style={{
                  border: "1px solid #ddd",
                  padding: "10px",
                  borderRadius: "5px",
                }}
                dangerouslySetInnerHTML={{ __html: selectedText || content }}
              />
            </div>
            <div>
              <h4>AI Suggestion:</h4>
              <div
                style={{
                  border: "1px solid #ddd",
                  padding: "10px",
                  borderRadius: "5px",
                  whiteSpace: "pre-wrap",
                }}
              >
                {aiSuggestion}
              </div>
            </div>
          </div>
          <div style={{ marginTop: "10px", textAlign: "right" }}>
            <button className="confirm" onClick={confirmEdit}>
              {loading ? "Loading" : "✅ Accept"}
            </button>
            <button className="cancel" onClick={cancelEdit}>
              ❌ Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default UI;
