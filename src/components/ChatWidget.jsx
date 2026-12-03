import { Fragment, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  sendChatMessage,
  getMyMemories,
  clearMyMemories,
  deleteSingleMemory,
} from '../services/chatService';
import { enrollmentService } from '../services/enrollmentService';
import { getCurrentRole } from '../utils/auth';
import './ChatWidget.css';

const QUICK_SUGGESTIONS = [
  'Học phí luyện thi IELTS 7.5+ là bao nhiêu?',
  'Nếu thi không đạt IELTS 7.5 có được học lại miễn phí không?',
  'Chính sách bảo lưu khóa học quy định như thế nào?',
  'Đăng ký giúp mình khóa IELTS mục tiêu 7.5+',
];

const ROLE_LABELS = {
  guest: 'Khách tham quan',
  student: 'Học viên',
  teacher: 'Giáo viên',
  admin: 'Quản trị viên',
};

const TOOL_LABELS = {
  get_available_courses: 'Dữ liệu Khóa học (Neon DB)',
  get_my_enrolled_courses: 'Khóa học của tôi (Neon DB)',
  search_center_policy: 'Quy chế & GraphRAG',
  prepare_course_enrollment: 'Đề xuất Ghi danh (HITL)',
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
      text: 'Xin chào! Mình là **Trợ lý AI NextStep**. Bạn cần tư vấn khóa học, tra cứu quy chế hay muốn mình hỗ trợ **đăng ký khóa học** trực tiếp?',
      toolsUsed: [],
      pendingAction: null,
      actionState: 'idle',
      actionError: '',
      isBlocked: false,
      time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
    },
  ];
}

export default function ChatWidget() {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState(createInitialMessages);
  const [isLoading, setIsLoading] = useState(false);
  const [showMemoryPanel, setShowMemoryPanel] = useState(false);
  const [memories, setMemories] = useState([]);
  const [loadingMemories, setLoadingMemories] = useState(false);
  const messagesEndRef = useRef(null);
  const msgSeqRef = useRef(1);

  const currentRole = getCurrentRole() || 'guest';

  const loadMemoriesList = async () => {
    if (currentRole === 'guest') return;
    setLoadingMemories(true);
    try {
      const res = await getMyMemories();
      setMemories(res?.data || []);
    } catch {
      setMemories([]);
    } finally {
      setLoadingMemories(false);
    }
  };

  const handleToggleMemoryPanel = () => {
    const nextOpen = !showMemoryPanel;
    setShowMemoryPanel(nextOpen);
    if (nextOpen) {
      loadMemoriesList();
    }
  };

  const handleClearMemories = async () => {
    setLoadingMemories(true);
    try {
      await clearMyMemories();
      setMemories([]);
    } finally {
      setLoadingMemories(false);
    }
  };

  const handleDeleteOneMemory = async (memoryKey) => {
    try {
      await deleteSingleMemory(memoryKey);
      setMemories((prev) => prev.filter((item) => item.key !== memoryKey));
    } catch {
      // Giữ nguyên UI nếu xóa thất bại
    }
  };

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

    const history = messages
      .filter((m) => m.id !== 'welcome' && !m.isBlocked)
      .slice(-6)
      .map((m) => ({
        role: m.sender === 'user' ? 'user' : 'assistant',
        content: m.text,
      }));

    setMessages((prev) => [...prev, userMsg]);
    if (!customText) {
      setInput('');
    }
    setIsLoading(true);

    try {
      const res = await sendChatMessage(textToSend, history);
      const payload = res?.data || {};
      const aiMsg = {
        id: nextId('a'),
        sender: 'ai',
        text: payload.reply || 'Xin lỗi, hiện tại mình chưa thể phản hồi câu hỏi này.',
        toolsUsed: payload.toolsUsed || [],
        pendingAction: payload.pendingAction || null,
        actionState: 'idle',
        actionError: '',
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
          pendingAction: null,
          actionState: 'idle',
          actionError: '',
          isBlocked: true,
          time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirmEnrollment = async (msgId, action) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, actionState: 'submitting', actionError: '' } : m))
    );

    try {
      await enrollmentService.enroll(action.course_id);
      setMessages((prev) => [
        ...prev.map((m) => (m.id === msgId ? { ...m, actionState: 'confirmed' } : m)),
        {
          id: nextId('a'),
          sender: 'ai',
          text: `🎉 Đăng ký thành công khóa học **${action.course_title}**! Bạn có thể kiểm tra ngay trong mục **Khóa học của tôi**.`,
          toolsUsed: [],
          pendingAction: null,
          actionState: 'idle',
          actionError: '',
          isBlocked: false,
          time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } catch (error) {
      const errMsg = error.response?.data?.message || 'Không thể hoàn tất đăng ký khóa học.';
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId ? { ...m, actionState: 'error', actionError: errMsg } : m
        )
      );
    }
  };

  const handleCancelEnrollment = (msgId, action) => {
    setMessages((prev) => [
      ...prev.map((m) => (m.id === msgId ? { ...m, actionState: 'cancelled' } : m)),
      {
        id: nextId('a'),
        sender: 'ai',
        text: `Đã hủy thao tác đăng ký khóa **${action.course_title}**. Bạn cần mình tư vấn thêm khóa nào khác không?`,
        toolsUsed: [],
        pendingAction: null,
        actionState: 'idle',
        actionError: '',
        isBlocked: false,
        time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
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
              {currentRole !== 'guest' && (
                <button
                  type="button"
                  className={`ns-chat-icon-btn ${showMemoryPanel ? 'ns-chat-icon-btn-active' : ''}`}
                  onClick={handleToggleMemoryPanel}
                  title="Trí nhớ dài hạn của AI (Xem / Xóa)"
                  aria-label="Trí nhớ dài hạn của AI"
                >
                  🧠
                </button>
              )}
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

          {showMemoryPanel && (
            <div className="ns-chat-memory-panel">
              <div className="ns-chat-memory-header">
                <strong>Hồ sơ AI ghi nhớ về bạn (TTL 90 ngày)</strong>
                {memories.length > 0 && (
                  <button
                    type="button"
                    className="ns-chat-memory-clear"
                    onClick={handleClearMemories}
                    disabled={loadingMemories}
                  >
                    Xóa hết
                  </button>
                )}
              </div>
              {loadingMemories ? (
                <p className="ns-chat-memory-empty">Đang tải dữ liệu trí nhớ...</p>
              ) : memories.length === 0 ? (
                <p className="ns-chat-memory-empty">
                  Chưa có thông tin ghi nhớ nào. Hãy chia sẻ trình độ, mục tiêu hoặc lịch rảnh để AI nhớ cho những lần sau!
                </p>
              ) : (
                <ul className="ns-chat-memory-list">
                  {memories.map((mem) => (
                    <li key={mem.key} className="ns-chat-memory-item">
                      <div>
                        <span>{mem.label}</span>
                        <strong>{mem.value}</strong>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteOneMemory(mem.key)}
                        title="Quên thông tin này"
                        aria-label={`Xóa ${mem.label}`}
                      >
                        ✕
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="ns-chat-body">
            {messages.map((msg) => (
              <div key={msg.id} className={`ns-chat-row ns-chat-row-${msg.sender}`}>
                <div
                  className={`ns-chat-bubble ns-chat-bubble-${msg.sender} ${
                    msg.isBlocked ? 'ns-chat-bubble-blocked' : ''
                  }`}
                >
                  <div className="ns-chat-text">{renderFormattedText(msg.text)}</div>

                  {msg.pendingAction?.type === 'enroll_course' && (
                    <div className="ns-chat-action-card">
                      <div className="ns-chat-action-title">Xác nhận ghi danh khóa học</div>
                      <div className="ns-chat-action-meta">
                        <strong>{msg.pendingAction.course_title}</strong>
                        <span>Học phí: {msg.pendingAction.price}</span>
                      </div>

                      {msg.actionState === 'confirmed' ? (
                        <div className="ns-chat-action-done">
                          <span>✓ Đã xác nhận ghi danh</span>
                          <button
                            type="button"
                            className="ns-chat-action-link"
                            onClick={() => {
                              setIsOpen(false);
                              navigate('/my-courses');
                            }}
                          >
                            Xem khóa học →
                          </button>
                        </div>
                      ) : msg.actionState === 'cancelled' ? (
                        <div className="ns-chat-action-cancelled">Đã hủy yêu cầu</div>
                      ) : (
                        <>
                          {msg.actionError && (
                            <p className="ns-chat-action-error">{msg.actionError}</p>
                          )}
                          <div className="ns-chat-action-buttons">
                            <button
                              type="button"
                              className="ns-chat-btn-confirm"
                              disabled={msg.actionState === 'submitting'}
                              onClick={() => handleConfirmEnrollment(msg.id, msg.pendingAction)}
                            >
                              {msg.actionState === 'submitting' ? 'Đang xử lý...' : 'Xác nhận đăng ký'}
                            </button>
                            <button
                              type="button"
                              className="ns-chat-btn-cancel"
                              disabled={msg.actionState === 'submitting'}
                              onClick={() => handleCancelEnrollment(msg.id, msg.pendingAction)}
                            >
                              Hủy
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {msg.pendingAction?.type === 'login_required' && (
                    <div className="ns-chat-action-card">
                      <div className="ns-chat-action-title">Cần đăng nhập tài khoản Học viên</div>
                      <div className="ns-chat-action-meta">
                        <strong>{msg.pendingAction.course_title}</strong>
                        <span>Học phí: {msg.pendingAction.price}</span>
                      </div>
                      <button
                        type="button"
                        className="ns-chat-btn-confirm"
                        onClick={() => {
                          setIsOpen(false);
                          navigate('/login');
                        }}
                      >
                        Đăng nhập để đăng ký →
                      </button>
                    </div>
                  )}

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
              placeholder="Nhập câu hỏi hoặc yêu cầu đăng ký khóa học..."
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
