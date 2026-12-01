import { Fragment, useEffect, useRef, useState } from 'react';
import { sendChatMessage } from '../services/chatService';
import { getCurrentRole } from '../utils/auth';
import './ChatWidget.css';

const QUICK_SUGGESTIONS = [
  'Học phí luyện thi IELTS 7.5+ là bao nhiêu?',
  'Nếu thi không đạt IELTS 7.5 có được học lại miễn phí không?',
  'Chính sách bảo lưu khóa học quy định như thế nào?',
  'Khóa học nào phù hợp cho người đi làm?',
];

const ROLE_LABELS = {
  guest: 'Khách tham quan',
  student: 'Học viên',
  teacher: 'Giáo viên',
  admin: 'Quản trị viên',
};

const TOOL_LABELS = {
  get_available_courses: 'Dữ liệu Khóa học (Neon DB)',
  search_center_policy: 'Quy chế & GraphRAG',
};

function renderFormattedText(text) {
  if (!text) return null;
  return text.split('\n').map((line, lineIdx) => {
    const parts = line.split(/(\*\*.*?\*\*)/g);
    return (
      <Fragment key={lineIdx}>
        {parts.map((part, partIdx) => {
          if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
            return <strong key={partIdx}>{part.slice(2, -2)}</strong>;
          }
          return <Fragment key={partIdx}>{part}</Fragment>;
        })}
        {lineIdx < text.split('\n').length - 1 && <br />}
      </Fragment>
    );
  });
}

function createInitialMessages() {
  return [
    {
      id: 'welcome',
      sender: 'ai',
      text: 'Xin chào! Mình là **Trợ lý AI NextStep**. Bạn cần tư vấn khóa học, học phí hay tra cứu chính sách bảo lưu, hoàn phí, cam kết đầu ra?',
      toolsUsed: [],
      isBlocked: false,
      time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
    },
  ];
}

export default function ChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState(createInitialMessages);
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);
  const msgSeqRef = useRef(1);

  const currentRole = getCurrentRole() || 'guest';

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading, isOpen]);

  const nextId = (prefix) => {
    msgSeqRef.current += 1;
    return `${prefix}-${msgSeqRef.current}`;
  };

  const handleSend = async (customText) => {
    const textToSend = (customText ?? input).trim();
    if (!textToSend || isLoading) return;

    const now = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    const userMsg = {
      id: nextId('u'),
      sender: 'user',
      text: textToSend,
      time: now,
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!customText) {
      setInput('');
    }
    setIsLoading(true);

    try {
      const res = await sendChatMessage(textToSend);
      const payload = res?.data || {};
      const aiMsg = {
        id: nextId('a'),
        sender: 'ai',
        text: payload.reply || 'Xin lỗi, hiện tại mình chưa thể phản hồi câu hỏi này.',
        toolsUsed: payload.toolsUsed || [],
        isBlocked: Boolean(payload.isBlocked),
        time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (error) {
      const errText =
        error.response?.data?.message ||
        'Không thể kết nối tới Trợ lý AI. Vui lòng kiểm tra server AI/Backend đang chạy.';
      setMessages((prev) => [
        ...prev,
        {
          id: nextId('e'),
          sender: 'ai',
          text: errText,
          toolsUsed: [],
          isBlocked: true,
          time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    handleSend();
  };

  const handleReset = () => {
    if (isLoading) return;
    setMessages(createInitialMessages());
  };

  return (
    <div className="ns-chat-root">
      {isOpen && (
        <section className="ns-chat-window" aria-label="Trợ lý AI NextStep">
          <header className="ns-chat-header">
            <div className="ns-chat-header-info">
              <div className="ns-chat-avatar" aria-hidden="true">
                AI
                <span className="ns-chat-status-dot" />
              </div>
              <div>
                <h3>Trợ lý AI NextStep</h3>
                <p>Chế độ: {ROLE_LABELS[currentRole] || 'Khách tham quan'}</p>
              </div>
            </div>
            <div className="ns-chat-header-actions">
              <button
                type="button"
                className="ns-chat-icon-btn"
                onClick={handleReset}
                title="Làm mới hội thoại"
                aria-label="Làm mới hội thoại"
              >
                ↻
              </button>
              <button
                type="button"
                className="ns-chat-icon-btn"
                onClick={() => setIsOpen(false)}
                title="Thu gọn"
                aria-label="Đóng khung chat"
              >
                ✕
              </button>
            </div>
          </header>

          <div className="ns-chat-body">
            {messages.map((msg) => (
              <div key={msg.id} className={`ns-chat-row ns-chat-row-${msg.sender}`}>
                <div
                  className={`ns-chat-bubble ns-chat-bubble-${msg.sender} ${
                    msg.isBlocked ? 'ns-chat-bubble-blocked' : ''
                  }`}
                >
                  <div className="ns-chat-text">{renderFormattedText(msg.text)}</div>
                  {msg.sender === 'ai' && msg.toolsUsed?.length > 0 && (
                    <div className="ns-chat-tools">
                      {msg.toolsUsed.map((toolName) => (
                        <span key={toolName} className="ns-chat-tool-badge">
                          {TOOL_LABELS[toolName] || toolName}
                        </span>
                      ))}
                    </div>
                  )}
                  <span className="ns-chat-time">{msg.time}</span>
                </div>
              </div>
            ))}

            {messages.length === 1 && !isLoading && (
              <div className="ns-chat-suggestions">
                <span className="ns-chat-suggestions-title">Gợi ý câu hỏi nhanh:</span>
                <div className="ns-chat-suggestions-list">
                  {QUICK_SUGGESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      className="ns-chat-suggestion-chip"
                      onClick={() => handleSend(q)}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {isLoading && (
              <div className="ns-chat-row ns-chat-row-ai">
                <div className="ns-chat-bubble ns-chat-bubble-ai ns-chat-typing">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <form className="ns-chat-footer" onSubmit={handleSubmit}>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Nhập câu hỏi về khóa học, học phí, quy chế..."
              maxLength={500}
              disabled={isLoading}
            />
            <button type="submit" disabled={isLoading || !input.trim()} aria-label="Gửi tin nhắn">
              Gửi
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        className={`ns-chat-launcher ${isOpen ? 'ns-chat-launcher-open' : ''}`}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={isOpen ? 'Đóng Trợ lý AI' : 'Mở Trợ lý AI NextStep'}
      >
        {isOpen ? (
          <span className="ns-chat-launcher-close">✕</span>
        ) : (
          <>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            <span className="ns-chat-launcher-label">Tư vấn AI</span>
          </>
        )}
      </button>
    </div>
  );
}
