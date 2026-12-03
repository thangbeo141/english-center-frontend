import axios from 'axios';
import apiClient from '../utils/api';

function getChatUrl(suffix = '') {
  const customChatUrl = import.meta.env.VITE_CHAT_API_URL;
  if (!customChatUrl) return null;
  return customChatUrl.replace(/\/+$/, '') + suffix;
}

/**
 * Gửi tin nhắn kèm lịch sử hội thoại gần nhất tới AI Gateway (/api/chat của Node.js Backend).
 */
export async function sendChatMessage(message, history = []) {
  const customUrl = getChatUrl('');
  const token = localStorage.getItem('token');

  if (customUrl) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await axios.post(customUrl, { message, history }, { headers, timeout: 45000 });
    return response.data;
  }

  const response = await apiClient.post('/chat', { message, history }, { timeout: 45000 });
  return response.data;
}

export async function getMyMemories() {
  const customUrl = getChatUrl('/memory');
  const token = localStorage.getItem('token');
  if (customUrl) {
    const response = await axios.get(customUrl, {
      headers: { Authorization: `Bearer ${token}` },
      timeout: 15000,
    });
    return response.data;
  }
  const response = await apiClient.get('/chat/memory', { timeout: 15000 });
  return response.data;
}

export async function clearMyMemories() {
  const customUrl = getChatUrl('/memory');
  const token = localStorage.getItem('token');
  if (customUrl) {
    const response = await axios.delete(customUrl, {
      headers: { Authorization: `Bearer ${token}` },
      timeout: 15000,
    });
    return response.data;
  }
  const response = await apiClient.delete('/chat/memory', { timeout: 15000 });
  return response.data;
}

export async function deleteSingleMemory(memoryKey) {
  const customUrl = getChatUrl(`/memory/${encodeURIComponent(memoryKey)}`);
  const token = localStorage.getItem('token');
  if (customUrl) {
    const response = await axios.delete(customUrl, {
      headers: { Authorization: `Bearer ${token}` },
      timeout: 15000,
    });
    return response.data;
  }
  const response = await apiClient.delete(`/chat/memory/${encodeURIComponent(memoryKey)}`, {
    timeout: 15000,
  });
  return response.data;
}

export async function warmupAiServices() {
  try {
    const customUrl = getChatUrl('/warmup');
    if (customUrl) {
      await axios.get(customUrl, { timeout: 8000 });
      return;
    }
    await apiClient.get('/chat/warmup', { timeout: 8000 });
  } catch {
    // Silent background warmup — không hiển thị lỗi cho người dùng
  }
}
