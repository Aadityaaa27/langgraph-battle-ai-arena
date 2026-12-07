import { useState, useEffect } from 'react';
import axios from 'axios';
import './App.css';
import ChatInterface from './components/ChatInterface';
import AuthPage from './components/AuthPage';

function App() {
  const [token, setToken] = useState(() => localStorage.getItem('arena_token') || '');
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('arena_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [checkingAuth, setCheckingAuth] = useState(Boolean(localStorage.getItem('arena_token')));

  useEffect(() => {
    if (!token) {
      setCheckingAuth(false);
      return;
    }
    let active = true;
    axios
      .get('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((res) => {
        if (active && res.data?.user) {
          setUser(res.data.user);
        }
      })
      .catch(() => {
        if (active) {
          localStorage.removeItem('arena_token');
          localStorage.removeItem('arena_user');
          setToken('');
          setUser(null);
        }
      })
      .finally(() => {
        if (active) setCheckingAuth(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const handleAuthSuccess = ({ token: newToken, user: newUser }) => {
    localStorage.setItem('arena_token', newToken);
    localStorage.setItem('arena_user', JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
  };

  const handleLogout = async () => {
    try {
      await axios.post('/api/auth/logout');
    } catch {
      // Ignore network errors on logout
    }
    localStorage.removeItem('arena_token');
    localStorage.removeItem('arena_user');
    setToken('');
    setUser(null);
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 dark:bg-zinc-950 text-zinc-500 dark:text-zinc-400">
        Loading AI Battle Arena...
      </div>
    );
  }

  if (!token || !user) {
    return <AuthPage onAuthSuccess={handleAuthSuccess} />;
  }

  return <ChatInterface user={user} token={token} onLogout={handleLogout} />;
}

export default App;
