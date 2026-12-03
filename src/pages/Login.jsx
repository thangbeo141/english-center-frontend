import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import apiClient from '../utils/api';
import { decodeToken } from '../utils/auth';
import './Login.css';

const DEMO_ACCOUNTS = [
  {
    name: 'Nguyễn Minh Anh',
    roleLabel: 'Quản trị hệ thống (Admin)',
    email: 'admin.demo@nextstep.edu.vn',
    password: '123456',
    initial: 'A',
    avatarBg: '#ece7f9',
    avatarColor: '#5b3ea8',
  },
  {
    name: 'Trần Hoàng Nam',
    roleLabel: 'Giáo viên IELTS',
    email: 'teacher.demo@nextstep.edu.vn',
    password: '123456',
    initial: 'N',
    avatarBg: '#e1f2f5',
    avatarColor: '#1c6d7d',
  },
  {
    name: 'Phạm Thảo Vy',
    roleLabel: 'Học viên (Đã ghi danh khóa học)',
    email: 'student.demo@nextstep.edu.vn',
    password: '123456',
    initial: 'V',
    avatarBg: '#f6e7e9',
    avatarColor: '#a63a4b',
  },
  {
    name: 'Lê Quốc Bảo',
    roleLabel: 'Học viên mới (Chưa đăng ký khóa)',
    email: 'student2.demo@nextstep.edu.vn',
    password: '123456',
    initial: 'B',
    avatarBg: '#faeedf',
    avatarColor: '#a8631c',
  },
];

export default function Login() {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [showDemos, setShowDemos] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const performLogin = async (email, password) => {
    setIsSubmitting(true);
    setIsError(false);
    setMessage('Đang kiểm tra thông tin...');

    try {
      const response = await apiClient.post('/auth/login', { email, password });
      const result = response.data;
      const token = result.data?.token;

      if (!token) {
        throw new Error('Không nhận được Token từ server!');
      }

      const userRole = decodeToken(token)?.role;
      if (!userRole) {
        throw new Error('Token không chứa role hợp lệ!');
      }

      localStorage.setItem('token', token);
      localStorage.setItem('role', userRole);

      setIsError(false);
      setMessage('Đăng nhập thành công! Đang vào hệ thống...');

      setTimeout(() => {
        if (userRole === 'admin') {
          navigate('/admin/users');
        } else if (userRole === 'teacher') {
          navigate('/teacher/schedule');
        } else {
          navigate('/');
        }
      }, 600);
    } catch (error) {
      const errorMsg = error.response?.data?.message || 'Lỗi kết nối đến máy chủ!';
      setIsError(true);
      setMessage(errorMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    await performLogin(formData.email, formData.password);
  };

  const handleDemoClick = async (account) => {
    if (isSubmitting) return;
    setFormData({
      email: account.email,
      password: account.password,
    });
    await performLogin(account.email, account.password);
  };

  return (
    <div className="ns-login-page">
      <div className="ns-login-container">
        <Link to="/" className="ns-login-back">
          ← Quay về Trang chủ
        </Link>

        <h1 className="ns-login-title">Đăng nhập</h1>
        <p className="ns-login-subtitle">Dùng email tài khoản NextStep của bạn.</p>

        <form className="ns-login-form" onSubmit={handleSubmit}>
          <div className="ns-login-field">
            <label htmlFor="login-email">Email</label>
            <input
              id="login-email"
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="ten@nextstep.edu.vn"
              required
              disabled={isSubmitting}
            />
          </div>

          <div className="ns-login-field">
            <label htmlFor="login-password">Mật khẩu</label>
            <input
              id="login-password"
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              placeholder="Nhập mật khẩu"
              required
              disabled={isSubmitting}
            />
          </div>

          <button type="submit" className="ns-login-submit" disabled={isSubmitting}>
            {isSubmitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
          </button>
        </form>

        {message && (
          <p className={`ns-login-status ${isError ? 'ns-login-status-error' : 'ns-login-status-ok'}`}>
            {message}
          </p>
        )}

        <div className="ns-demo-box">
          <button
            type="button"
            className="ns-demo-toggle"
            onClick={() => setShowDemos((prev) => !prev)}
            aria-expanded={showDemos}
          >
            <span>
              {showDemos ? '▼' : '▶'} Tài khoản demo ({DEMO_ACCOUNTS.length})
            </span>
            <small>1-click đăng nhập</small>
          </button>

          {showDemos && (
            <div className="ns-demo-list">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  className="ns-demo-item"
                  onClick={() => handleDemoClick(acc)}
                  disabled={isSubmitting}
                >
                  <span
                    className="ns-demo-avatar"
                    style={{ backgroundColor: acc.avatarBg, color: acc.avatarColor }}
                  >
                    {acc.initial}
                  </span>
                  <span className="ns-demo-info">
                    <strong>{acc.name}</strong>
                    <small>{acc.roleLabel}</small>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <p className="ns-login-register">
          Bạn chưa có tài khoản? <Link to="/register">Đăng ký ngay</Link>
        </p>
      </div>
    </div>
  );
}
