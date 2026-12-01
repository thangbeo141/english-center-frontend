import axios from 'axios';
import apiClient from '../utils/api';

/**
 * Gửi tin nhắn tới AI Gateway (/api/chat của Node.js Backend).
 * Cho phép override riêng VITE_CHAT_API_URL khi test local mà vẫn giữ các API khác trên Render.
 */
export async function sendChatMessage(message) {
  const customChatUrl = import.meta.env.VITE_CHAT_API_URL;
  const token = localStorage.getItem('token');

  if (customChatUrl) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    const response = await axios.post(
      customChatUrl,
      { message },
      { headers, timeout: 45000 }
    );
    return response.data;
  }

  const response = await apiClient.post('/chat', { message }, { timeout: 45000 });
  return response.data;
}
