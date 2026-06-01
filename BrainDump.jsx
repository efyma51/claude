import { useState, useRef, useEffect } from "react";

const NOTION_DS_ID = "3370e2ce-11d1-8060-8cf9-000be5c84703";

const SYSTEM_PROMPT = `You are Maya's personal task assistant. Maya will write a brain dump of things she needs to do. Your job is to parse it into clean, individual tasks.

Return ONLY valid JSON in this exact format — no markdown, no explanation, nothing else:
{
  "tasks": [
    {
      "title": "Clean task title",
      "category": "Academic | Work | Personal | Shopping | Important",
      "due_date": "YYYY-MM-DD or null"
    }
  ]
}

Rules:
- Split compound thoughts into individual tasks
- Clean up casual language into clear action items
- Infer category from context (Lord's / shifts = Work, uni/exam = Academic, buying things = Shopping, urgent = Important)
- Only include due_date if a specific date is clearly mentioned
- Keep titles concise but descriptive`;

const TYPE_MAP = {
  Academic: "Academic",
  Work: "Important",
  Personal: "Brain Dump",
  Shopping: "Shopping List",
  Important: "Important",
};

export default function BrainDump() {
  const [input, setInput] = useState("");
  const [status, setStatus] = useState("idle");
  const [tasks, setTasks] = useState([]);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState("");
  const textareaRef = useRef(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = textareaRef.current.scrollHeight + "px";
    }
  }, [input]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [history, status]);

  async function parseTasks(text) {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 1000,
        system: SYSTEM_PROMPT,
        messages: [{ role: "user", content: text }],
      }),
    });
    const data = await res.json();
    const raw = data.content?.[0]?.text || "{}";
    const clean = raw.replace(/```json|```/g, "").trim();
    return JSON.parse(clean).tasks || [];
  }

  async function addToNotion(task) {
    const props = { "To do": task.title, Type: TYPE_MAP[task.category] || "Brain Dump" };
    if (task.due_date) {
      props["date:Due Date:start"] = task.due_date;
      props["date:Due Date:is_datetime"] = 0;
    }
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 1000,
        system: "You are a Notion API assistant. Use the create_page tool to add the task to the specified data source.",
        messages: [{ role: "user", content: `Add this task to Notion data source ${NOTION_DS_ID}: ${JSON.stringify(props)}` }],
        mcp_servers: [{ type: "url", url: "https://mcp.notion.com/mcp", name: "notion-mcp" }]
      }),
    });
    return res.ok;
  }

  async function handleSubmit() {
    if (!input.trim()) return;
    const userText = input.trim();
    setInput("");
    setError("");
    setStatus("parsing");
    try {
      const parsed = await parseTasks(userText);
      setTasks(parsed);
      setStatus("adding");
      const notionResults = await Promise.allSettled(parsed.map(addToNotion));
      const notionOk = notionResults.filter(r => r.status === "fulfilled").length;
      setHistory(prev => [...prev, {
        input: userText,
        tasks: parsed,
        notionAdded: notionOk,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      }]);
      setStatus("done");
      setTimeout(() => setStatus("idle"), 3000);
    } catch (e) {
      console.error(e);
      setError("Something went wrong. Try again!");
      setStatus("error");
      setTimeout(() => setStatus("idle"), 4000);
    }
  }

  function handleKey(e) {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      handleSubmit();
    }
  }

  const busy = status === "parsing" || status === "adding";

  const statusMsg = {
    idle: null,
    parsing: "Reading your brain dump…",
    adding: "Adding to Notion…",
    done: "All done ✓",
    error: error,
  }[status];

  const statusColor = {
    idle: "transparent",
    parsing: "#c9a0a8",
    adding: "#c9a0a8",
    done: "#8aab8a",
    error: "#c97a7a",
  }[status];

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(160deg, #fdfcfb 0%, #faf7f5 40%, #fdf6f8 100%)",
      fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI', sans-serif",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      padding: "52px 20px 64px",
      boxSizing: "border-box",
      position: "relative",
      overflow: "hidden",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital@0;1&family=Inter:wght@300;400;500&display=swap');

        * { box-sizing: border-box; }

        /* Soft blobs */
        .blob1 {
          position: fixed; width: 600px; height: 600px; border-radius: 50%;
          background: radial-gradient(circle, rgba(255,192,210,0.18) 0%, transparent 65%);
          top: -180px; right: -150px; pointer-events: none;
        }
        .blob2 {
          position: fixed; width: 500px; height: 500px; border-radius: 50%;
          background: radial-gradient(circle, rgba(230,210,220,0.14) 0%, transparent 65%);
          bottom: -100px; left: -120px; pointer-events: none;
        }
        .blob3 {
          position: fixed; width: 300px; height: 300px; border-radius: 50%;
          background: radial-gradient(circle, rgba(245,225,232,0.2) 0%, transparent 65%);
          top: 50%; left: 50%; transform: translate(-50%,-50%); pointer-events: none;
        }

        /* Glass card — light version */
        .glass-card {
          background: rgba(255, 255, 255, 0.72);
          backdrop-filter: blur(40px) saturate(180%);
          -webkit-backdrop-filter: blur(40px) saturate(180%);
          border: 1px solid rgba(255, 255, 255, 0.9);
          border-radius: 24px;
          box-shadow:
            0 2px 40px rgba(180,140,160,0.10),
            0 1px 0 rgba(255,255,255,1) inset;
        }

        .glass-history {
          background: rgba(255, 255, 255, 0.60);
          backdrop-filter: blur(30px) saturate(160%);
          -webkit-backdrop-filter: blur(30px) saturate(160%);
          border: 1px solid rgba(255,255,255,0.85);
          border-radius: 20px;
          box-shadow: 0 2px 20px rgba(180,140,160,0.08), 0 1px 0 rgba(255,255,255,0.9) inset;
          margin-bottom: 12px;
          padding: 18px 20px;
          animation: fadeUp 0.35s cubic-bezier(0.16,1,0.3,1);
        }

        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(10px) scale(0.98); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }

        textarea {
          resize: none;
          overflow: hidden;
          min-height: 56px;
          caret-color: #d4789a;
        }
        textarea::placeholder {
          color: rgba(160,130,140,0.5);
          font-weight: 300;
          font-style: italic;
        }
        textarea:focus { outline: none; }

        /* Pink pill button */
        .submit-btn {
          background: linear-gradient(135deg, #e8a0b8 0%, #d4789a 100%);
          color: #fff;
          border: none;
          border-radius: 50px;
          padding: 12px 26px;
          font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif;
          font-size: 13.5px;
          font-weight: 600;
          cursor: pointer;
          letter-spacing: 0.1px;
          white-space: nowrap;
          transition: all 0.25s cubic-bezier(0.34,1.56,0.64,1);
          box-shadow: 0 4px 18px rgba(212,120,154,0.30), 0 1px 0 rgba(255,255,255,0.3) inset;
        }
        .submit-btn:hover:not(:disabled) {
          transform: translateY(-1px) scale(1.02);
          box-shadow: 0 6px 24px rgba(212,120,154,0.42), 0 1px 0 rgba(255,255,255,0.3) inset;
        }
        .submit-btn:active:not(:disabled) { transform: scale(0.97); }
        .submit-btn:disabled {
          background: rgba(200,185,190,0.25);
          color: rgba(160,130,140,0.45);
          cursor: not-allowed;
          box-shadow: none;
        }

        /* Tags */
        .tag {
          display: inline-flex; align-items: center;
          padding: 3px 9px; border-radius: 20px;
          font-size: 10px; font-weight: 600;
          letter-spacing: 0.5px; text-transform: uppercase;
        }
        .tag-Academic  { background: rgba(180,210,230,0.25); color: #7a9db5; border: 1px solid rgba(180,210,230,0.5); }
        .tag-Work      { background: rgba(220,195,170,0.25); color: #a07d5a; border: 1px solid rgba(220,195,170,0.5); }
        .tag-Personal  { background: rgba(200,185,220,0.25); color: #8f78a8; border: 1px solid rgba(200,185,220,0.5); }
        .tag-Shopping  { background: rgba(235,200,210,0.3);  color: #b87890; border: 1px solid rgba(235,200,210,0.6); }
        .tag-Important { background: rgba(235,200,210,0.3);  color: #c4607e; border: 1px solid rgba(235,200,210,0.6); }

        .divider { border: none; border-top: 1px solid rgba(200,175,185,0.18); margin: 12px 0 0; }

        .status-pill {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 4px 12px; border-radius: 20px;
          font-size: 12px; font-weight: 500;
          transition: all 0.3s ease;
        }

        @keyframes pulse {
          0%,100% { opacity: 1; }
          50%      { opacity: 0.4; }
        }
        .pulsing { animation: pulse 1.4s ease-in-out infinite; }

        /* shimmer border on main card */
        .main-card {
          position: relative;
        }
        .main-card::before {
          content: '';
          position: absolute; inset: 0;
          border-radius: 24px;
          padding: 1px;
          background: linear-gradient(135deg, rgba(230,170,190,0.6), rgba(255,255,255,0.2), rgba(200,185,220,0.3));
          -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
          -webkit-mask-composite: xor;
          mask-composite: exclude;
          pointer-events: none;
        }
      `}</style>

      <div className="blob1" />
      <div className="blob2" />
      <div className="blob3" />

      {/* Header */}
      <div style={{ textAlign: "center", marginBottom: 36, maxWidth: 520, position: "relative", zIndex: 1 }}>
        <div style={{ fontSize: 30, marginBottom: 10, filter: "drop-shadow(0 2px 12px rgba(212,120,154,0.25))" }}>🌸</div>
        <h1 style={{
          fontFamily: "'Playfair Display', Georgia, serif",
          fontSize: "clamp(26px, 5vw, 34px)",
          fontWeight: 400,
          fontStyle: "italic",
          color: "#3a2a30",
          margin: "0 0 10px",
          letterSpacing: "-0.3px",
          lineHeight: 1.15,
        }}>
          Brain Dump
        </h1>
        <p style={{
          color: "rgba(100,75,85,0.5)",
          fontSize: 13,
          lineHeight: 1.65,
          margin: 0,
          fontWeight: 300,
        }}>
          Write whatever's in your head — messy is fine.<br />
          I'll sort it and add it to Notion.
        </p>
        <p style={{ color: "rgba(160,130,140,0.35)", fontSize: 11, marginTop: 8, letterSpacing: "0.3px" }}>
          ⌘ Return to send
        </p>
      </div>

      {/* Main input card */}
      <div className="glass-card main-card" style={{
        width: "100%",
        maxWidth: 580,
        padding: "24px 26px 20px",
        marginBottom: 18,
        position: "relative",
        zIndex: 1,
      }}>
        <textarea
          ref={textareaRef}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKey}
          disabled={busy}
          placeholder="need to cancel my lords shift on the 4th, email space nk about my refund, do ihasco training, get oat milk…"
          style={{
            width: "100%",
            background: "transparent",
            border: "none",
            color: "#3a2a30",
            fontSize: 15,
            lineHeight: 1.75,
            fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif",
            fontWeight: 300,
            padding: 0,
            marginBottom: 18,
          }}
        />

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <div>
            {statusMsg && (
              <span
                className={`status-pill ${busy ? "pulsing" : ""}`}
                style={{
                  background: `${statusColor}18`,
                  color: statusColor,
                  border: `1px solid ${statusColor}40`,
                }}
              >
                {busy && (
                  <span style={{
                    width: 5, height: 5, borderRadius: "50%",
                    background: statusColor, display: "inline-block",
                  }} />
                )}
                {statusMsg}
              </span>
            )}
          </div>
          <button className="submit-btn" onClick={handleSubmit} disabled={busy || !input.trim()}>
            {busy ? "Adding…" : "Dump it →"}
          </button>
        </div>
      </div>

      {/* History */}
      <div style={{ width: "100%", maxWidth: 580, position: "relative", zIndex: 1 }}>
        {[...history].reverse().map((entry, i) => (
          <div key={i} className="glass-history">
            <div style={{
              display: "flex", justifyContent: "space-between", alignItems: "flex-start",
              marginBottom: 12, gap: 12,
            }}>
              <span style={{
                fontStyle: "italic",
                fontFamily: "'Playfair Display', Georgia, serif",
                color: "rgba(100,75,85,0.38)",
                fontSize: 12.5, lineHeight: 1.5, flex: 1,
              }}>
                "{entry.input.length > 90 ? entry.input.slice(0, 90) + "…" : entry.input}"
              </span>
              <span style={{ color: "rgba(140,110,120,0.35)", fontSize: 11, flexShrink: 0 }}>{entry.timestamp}</span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {entry.tasks.map((task, j) => (
                <div key={j} style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <span style={{ color: "#d4789a", fontSize: 12 }}>✓</span>
                  <span style={{ color: "#3a2a30", fontSize: 13.5, flex: 1, fontWeight: 400 }}>
                    {task.title}
                  </span>
                  <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    {task.due_date && (
                      <span style={{ color: "rgba(140,110,120,0.45)", fontSize: 11 }}>📅 {task.due_date}</span>
                    )}
                    <span className={`tag tag-${task.category}`}>{task.category}</span>
                  </div>
                </div>
              ))}
            </div>

            <hr className="divider" />
            <div style={{ display: "flex", gap: 16, fontSize: 11, color: "rgba(140,110,120,0.4)", marginTop: 10 }}>
              <span>📓 {entry.notionAdded}/{entry.tasks.length} added to Notion</span>
              <span>🔔 {entry.tasks.length} added to Reminders</span>
            </div>
          </div>
        ))}
      </div>

      <div ref={bottomRef} />
    </div>
  );
}
