import axios from 'axios';
import apiClient from '../utils/api';

/**
 * Gửi tin nhắn kèm lịch sử hội thoại gần nhất tới AI Gateway (/api/chat của Node.js Backend).
 */
export async function sendChatMessage(message, history = []) {
  const customChatUrl = import.meta.env.VITE_CHAT_API_URL;
  const token = localStorage.getItem('token');

  if (customChatUrl) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    const response = await axios.post(
      customChatUrl,
      { message, history },
      { headers, timeout: 45000 }
    );
    return response.data;
  }

  const response = await apiClient.post('/chat', { message, history }, { timeout: 45000 });
  return response.data;
}
