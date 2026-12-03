import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import Navbar from './Navbar';
import ChatWidget from './ChatWidget';
import { warmupAiServices } from '../services/chatService';
import nextStepBanner from '../assets/Home/69b85c99-8690-4722-a8cf-2fc981a019a6.jpg';
import './Layout.css';

export default function Layout() {
  useEffect(() => {
    warmupAiServices();
  }, []);

  return (
    <div>
      <Navbar />
      <div className="site-banner">
        <img src={nextStepBanner} alt="Tiếng Anh không khó vì có NextStep" />
      </div>
      {/* Nơi các trang con tự động hiển thị */}
      <main>
        <Outlet />
      </main>
      <ChatWidget />
    </div>
  );
}