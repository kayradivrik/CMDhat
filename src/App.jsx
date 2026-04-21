import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Terminal, Minus, X, Square, Maximize2, Wifi, Battery, Volume2, Search, User, Image, RefreshCw, Users } from 'lucide-react';
import { format } from 'date-fns';
import { io } from 'socket.io-client';
import BootScreen from './BootScreen';
import './App.css';
import './ContextMenu.css';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3001';

const WALLPAPERS = [
  { id: 'dark-teal',     label: 'Dark Teal',     style: { background: 'linear-gradient(135deg, #0f2027, #203a43, #2c5364)' } },
  { id: 'midnight-blue', label: 'Midnight Blue',  style: { background: 'linear-gradient(135deg, #090979, #020024, #00d4ff33)' } },
  { id: 'dark-purple',   label: 'Dark Purple',    style: { background: 'linear-gradient(135deg, #1a0533, #6b2fa0, #1a0533)' } },
  { id: 'deep-red',      label: 'Deep Red',       style: { background: 'linear-gradient(135deg, #200122, #6f0000)' } },
  { id: 'forest',        label: 'Forest',         style: { background: 'linear-gradient(135deg, #0a2e0a, #1a5c1a, #0a2e0a)' } },
  { id: 'ocean',         label: 'Ocean',          style: { background: 'linear-gradient(135deg, #001E3C, #0055a5, #001E3C)' } },
  { id: 'sunset',        label: 'Sunset',         style: { background: 'linear-gradient(135deg, #1a0000, #8B0000, #FF4500, #FF8C00)' } },
  { id: 'black',         label: 'Pure Black',     style: { background: '#050505' } },
];

const MIN_W = 400, MIN_H = 280;
const DEFAULT_W = 720, DEFAULT_H = 460;

export default function App() {
  const [booting, setBooting] = useState(true);
  const handleBootFinish = useCallback(() => setBooting(false), []);
  const [time, setTime] = useState(new Date());
  const [wallpaperId, setWallpaperId] = useState('dark-teal');

  const [isCmdOpen, setIsCmdOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);

  // Window geometry
  const [cmdRect, setCmdRect] = useState({ x: null, y: null, w: DEFAULT_W, h: DEFAULT_H });
  const preMaxRect = useRef(null);

  const [username, setUsername] = useState('');
  const [isUsernameSet, setIsUsernameSet] = useState(false);
  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState('');
  const [socket, setSocket] = useState(null);
  
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [typingUsers, setTypingUsers] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const [ctxMenu, setCtxMenu] = useState({ visible: false, x: 0, y: 0 });
  const [dialog, setDialog] = useState(null);
  const [nickInput, setNickInput] = useState('');

  const dragState = useRef({ dragging: false, startX: 0, startY: 0, origX: 0, origY: 0 });
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  // ── Notification Sound ──────────────────────────────────────────────────────
  const playNotification = useCallback(() => {
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(880, audioCtx.currentTime);
      gainNode.gain.setValueAtTime(0, audioCtx.currentTime);
      gainNode.gain.linearRampToValueAtTime(0.1, audioCtx.currentTime + 0.01);
      gainNode.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 0.1);

      oscillator.start();
      oscillator.stop(audioCtx.currentTime + 0.1);
    } catch(e) { console.warn('Audio play failed', e); }
  }, []);

  // ── Time ────────────────────────────────────────────────────────────────────
  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // ── Scroll ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isCmdOpen, isUsernameSet]);

  // ── Focus Input ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (isCmdOpen && !isMinimized) setTimeout(() => inputRef.current?.focus(), 120);
    if (isCmdOpen && !isMinimized) setUnreadCount(0);
  }, [isCmdOpen, isMinimized]);

  // ── Socket ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!isUsernameSet || !username) return;
    const sock = io(SOCKET_URL);
    setSocket(sock);

    sock.on('connect', () => {
      sock.emit('set_username', username);
      setMessages(prev => [...prev, { type: 'system', text: `Sunucuya bağlandı. Hoş geldin, ${username}! Yazmaya başla...`, id: Date.now() }]);
    });

    sock.on('receive_message', data => {
      setMessages(prev => [...prev, { ...data, id: Date.now() + Math.random() }]);
      if (isMinimized || !isCmdOpen) {
        setUnreadCount(prev => prev + 1);
        playNotification();
      } else if (data.username !== username) {
        playNotification();
      }
    });

    sock.on('system_message', data => {
      setMessages(prev => [...prev, { type: 'system', text: data.text, id: Date.now() + Math.random() }]);
    });

    sock.on('update_users', users => {
      setOnlineUsers(users);
    });

    sock.on('user_typing', ({ username: tUser, isTyping }) => {
      setTypingUsers(prev => {
        if (isTyping) return Array.from(new Set([...prev, tUser]));
        return prev.filter(u => u !== tUser);
      });
    });

    return () => sock.close();
  }, [isUsernameSet, username, isMinimized, isCmdOpen, playNotification]);

  // ── Global click → close ctx menu ───────────────────────────────────────────
  useEffect(() => {
    const close = () => setCtxMenu(m => ({ ...m, visible: false }));
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, []);

  // ── Init position ────────────────────────────────────────────────────────────
  const initCmdPos = useCallback(() => {
    setCmdRect(r => r.x === null
      ? { x: Math.max(0, (window.innerWidth - DEFAULT_W) / 2), y: Math.max(0, (window.innerHeight - DEFAULT_H) / 2), w: DEFAULT_W, h: DEFAULT_H }
      : r
    );
  }, []);

  // ── Drag header ──────────────────────────────────────────────────────────────
  const onDragMouseDown = (e) => {
    if (isMaximized) return;
    e.preventDefault();
    const ds = dragState.current;
    ds.startX = e.clientX; ds.startY = e.clientY;
    ds.origX = cmdRect.x;  ds.origY = cmdRect.y;

    const onMove = ev => {
      setCmdRect(r => ({ ...r, x: ds.origX + ev.clientX - ds.startX, y: ds.origY + ev.clientY - ds.startY }));
    };
    const onUp = () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  // ── Resize handles ───────────────────────────────────────────────────────────
  const onResizeMouseDown = (e, edge) => {
    if (isMaximized) return;
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX, startY = e.clientY;
    const { x: ox, y: oy, w: ow, h: oh } = cmdRect;

    const onMove = ev => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      let nx = ox, ny = oy, nw = ow, nh = oh;
      if (edge.includes('e')) nw = Math.max(MIN_W, ow + dx);
      if (edge.includes('s')) nh = Math.max(MIN_H, oh + dy);
      if (edge.includes('w')) { nw = Math.max(MIN_W, ow - dx); if (nw > MIN_W) nx = ox + dx; }
      if (edge.includes('n')) { nh = Math.max(MIN_H, oh - dy); if (nh > MIN_H) ny = oy + dy; }
      setCmdRect({ x: nx, y: ny, w: nw, h: nh });
    };
    const onUp = () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  // ── Maximize / Restore ───────────────────────────────────────────────────────
  const handleMaximize = () => {
    if (!isMaximized) {
      preMaxRect.current = { ...cmdRect };
      setIsMaximized(true);
    } else {
      setIsMaximized(false);
      if (preMaxRect.current) setCmdRect(preMaxRect.current);
    }
  };

  // ── Window handlers ──────────────────────────────────────────────────────────
  const handleOpenCmd = () => {
    initCmdPos();
    setIsCmdOpen(true);
    setIsMinimized(false);
    setUnreadCount(0);
    if (!isUsernameSet) {
      setMessages([{ type: 'system', text: 'Microsoft Windows [Version 10.0.22631.3155]\n(c) Microsoft Corporation. All rights reserved.\n\nKullanıcı adını gir ve Enter\'a bas:', id: Date.now() }]);
    }
  };
  const handleCloseCmd = () => { setIsCmdOpen(false); setIsMaximized(false); };
  const handleMinimize = () => setIsMinimized(true);

  // ── Chat input ───────────────────────────────────────────────────────────────
  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      if (!inputValue.trim()) return;
      const val = inputValue.trim();
      setInputValue('');
      if (!isUsernameSet) {
        if (val.length < 2) { setMessages(prev => [...prev, { type: 'system', text: 'Kullanıcı adı en az 2 karakter olmalı.', id: Date.now() }]); return; }
        setUsername(val);
        setIsUsernameSet(true);
      } else {
        socket?.emit('send_message', { type: 'chat', username, message: val, timestamp: new Date().toISOString() });
        socket?.emit('typing', false);
      }
    }
  };

  const onInputChange = (e) => {
    setInputValue(e.target.value);
    if (isUsernameSet && socket) {
      socket.emit('typing', true);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        socket.emit('typing', false);
      }, 2000);
    }
  };

  const handleNickChange = () => { setNickInput(username); setDialog({ type: 'nickname' }); setCtxMenu(m => ({ ...m, visible: false })); };
  const confirmNickChange = () => {
    const val = nickInput.trim();
    if (!val || val.length < 2) return;
    const old = username;
    setUsername(val);
    socket?.emit('set_username', val);
    socket?.emit('send_message', { type: 'chat', username: '🔔 Sistem', message: `${old} artık ${val} adını kullanıyor.`, timestamp: new Date().toISOString() });
    setMessages(prev => [...prev, { type: 'system', text: `Kullanıcı adın "${val}" olarak değiştirildi.`, id: Date.now() }]);
    setDialog(null);
  };

  if (booting) return <BootScreen onFinish={handleBootFinish} />;

  const winStyle = isMaximized
    ? { left: 0, top: 0, width: '100vw', height: `calc(100vh - 48px)` }
    : { left: cmdRect.x ?? 0, top: cmdRect.y ?? 0, width: cmdRect.w, height: cmdRect.h };

  const currentWallpaper = WALLPAPERS.find(w => w.id === wallpaperId) || WALLPAPERS[0];
  const cursors = { n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize', ne: 'nesw-resize', sw: 'nesw-resize', nw: 'nwse-resize', se: 'nwse-resize' };

  return (
    <div className="desktop" style={currentWallpaper.style} onContextMenu={e => { e.preventDefault(); setCtxMenu({ visible: true, x: e.clientX, y: e.clientY }); }}>
      <div className="desktop-overlay" />

      {/* Icons */}
      <div className="desktop-icons">
        <div className="icon-wrapper" onDoubleClick={handleOpenCmd}>
          <Terminal size={38} color="#16c60c" />
          <span className="icon-label">CMD Chat</span>
        </div>
      </div>

      {/* Window */}
      <AnimatePresence>
        {isCmdOpen && !isMinimized && (
          <motion.div key="cmd" initial={{ opacity: 0, scale: 0.88 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.88 }} transition={{ duration: 0.18 }} className={`cmd-window ${isMaximized ? 'cmd-maximized' : ''}`} style={winStyle}>
            {!isMaximized && ['n','s','e','w','ne','nw','se','sw'].map(edge => (
              <div key={edge} className={`resize-handle resize-${edge}`} style={{ cursor: cursors[edge] }} onMouseDown={e => onResizeMouseDown(e, edge)} />
            ))}
            <div className="cmd-header" onMouseDown={onDragMouseDown} onDoubleClick={handleMaximize}>
              <div className="cmd-title">
                <Terminal size={14} color="#16c60c" />
                <span>Komut İstemi — {isUsernameSet ? `${username} @ Chat` : 'Giriş'}</span>
                {onlineUsers.length > 0 && (
                  <div className="cmd-online-badge">
                    <Users size={12} />
                    <span>{onlineUsers.length} Online</span>
                    <div className="online-list-tooltip">
                        {onlineUsers.map((u, i) => <div key={i}>{u}</div>)}
                    </div>
                  </div>
                )}
              </div>
              <div className="cmd-controls-wrapper" onMouseDown={e => e.stopPropagation()}>
                <div className="cmd-btn" onClick={handleMinimize} title="Küçült"><Minus size={14} /></div>
                <div className="cmd-btn" onClick={handleMaximize} title={isMaximized ? 'Geri Yükle' : 'Ekranı Kapla'}>{isMaximized ? <Maximize2 size={13} /> : <Square size={12} />}</div>
                <div className="cmd-btn close" onClick={handleCloseCmd} title="Kapat"><X size={14} /></div>
              </div>
            </div>
            <div className="cmd-body" onClick={() => inputRef.current?.focus()}>
              {messages.map(msg => {
                if (msg.type === 'system') return <div key={msg.id} className="cmd-line text-gray">{msg.text}</div>;
                const isMe = msg.username === username;
                return (
                  <div key={msg.id} className="cmd-line">
                    <span className="text-gray">[{format(new Date(msg.timestamp), 'HH:mm:ss')}]</span>{' '}
                    <span className={isMe ? 'text-green' : 'text-blue'}>{msg.username}</span>
                    <span className="text-white"> &gt; </span>
                    <span className="text-white">{msg.message}</span>
                  </div>
                );
              })}
              {typingUsers.length > 0 && (
                <div className="cmd-line text-gray italic">
                  {typingUsers.join(', ')} {typingUsers.length > 1 ? 'yazıyorlar...' : 'yazıyor...'}
                </div>
              )}
              <div className="cmd-input-container">
                <span className="cmd-prompt">{!isUsernameSet ? 'Kullanici\\Adi>' : `C:\\Users\\${username}\\Chat>`}</span>
                <input ref={inputRef} className="cmd-input" value={inputValue} onChange={onInputChange} onKeyDown={handleKeyDown} autoComplete="off" spellCheck="false" />
              </div>
              <div ref={messagesEndRef} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Context Menu */}
      <AnimatePresence>
        {ctxMenu.visible && (
          <motion.div className="context-menu" style={{ left: ctxMenu.x, top: ctxMenu.y }} initial={{ opacity: 0, scale: 0.9, y: -6 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9, y: -6 }} transition={{ duration: 0.12 }} onClick={e => e.stopPropagation()}>
            <div className="context-menu-item" onClick={() => { setDialog({ type: 'wallpaper' }); setCtxMenu(m => ({ ...m, visible: false })); }}><Image size={14} /> Duvar Kağıdı Değiştir</div>
            {isUsernameSet && <div className="context-menu-item" onClick={handleNickChange}><User size={14} /> Kullanıcı Adını Değiştir</div>}
            <div className="context-menu-separator" />
            <div className="context-menu-item" onClick={() => window.location.reload()}><RefreshCw size={14} /> Yenile</div>
            <div className="context-menu-item" onClick={() => { setCtxMenu(m => ({ ...m, visible: false })); handleOpenCmd(); }}><Terminal size={14} /> CMD Chat Aç</div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Wallpaper Dialog */}
      <AnimatePresence>
        {dialog?.type === 'wallpaper' && (
          <motion.div className="custom-dialog-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDialog(null)}>
            <motion.div className="custom-dialog wallpaper-dialog" initial={{ scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.85, opacity: 0 }} transition={{ duration: 0.18 }} onClick={e => e.stopPropagation()}>
              <h3>🖼️ Duvar Kağıdı Seç</h3>
              <div className="wallpaper-grid">{WALLPAPERS.map(w => <div key={w.id} className={`wallpaper-thumb ${w.id === wallpaperId ? 'selected' : ''}`} style={w.style} onClick={() => { setWallpaperId(w.id); setDialog(null); }} title={w.label}><span>{w.label}</span></div>)}</div>
              <div className="custom-dialog-actions"><button className="btn-secondary" onClick={() => setDialog(null)}>İptal</button></div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Nickname Dialog */}
      <AnimatePresence>
        {dialog?.type === 'nickname' && (
          <motion.div className="custom-dialog-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDialog(null)}>
            <motion.div className="custom-dialog" initial={{ scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.85, opacity: 0 }} transition={{ duration: 0.18 }} onClick={e => e.stopPropagation()}>
              <h3>👤 Kullanıcı Adını Değiştir</h3>
              <input type="text" placeholder="Yeni kullanıcı adı..." value={nickInput} onChange={e => setNickInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && confirmNickChange()} autoFocus maxLength={24} />
              <div className="custom-dialog-actions"><button className="btn-secondary" onClick={() => setDialog(null)}>İptal</button><button className="btn-primary" onClick={confirmNickChange}>Kaydet</button></div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Taskbar */}
      <div className="taskbar" onContextMenu={e => e.stopPropagation()}>
        <div className="taskbar-start">
          <div className="taskbar-item start-btn"><svg viewBox="0 0 88 88" width="20" height="20"><path fill="#0078D7" d="M0,12.402l35.687-4.86l0.016,34.423l-35.67-0.203L0,12.402z M35.67,46.154l0.021,34.254l-35.67-4.834V46.541L35.67,46.154zM88.006,3.618v38.16l-47.534,0.06l-0.031-35.48L88.006,3.618z M88.006,46.154v38.204l-47.535-6.529l0.031-35.918L88.006,46.154z"/></svg></div>
          <div className="taskbar-search"><Search size={14} /><span>Ara</span></div>
        </div>
        <div className="taskbar-center">
          <div className={`taskbar-item ${isCmdOpen ? 'active' : ''}`} title="CMD Chat" onClick={isCmdOpen ? () => setIsMinimized(m => !m) : handleOpenCmd}>
            <Terminal size={20} color="#16c60c" />
            {isCmdOpen && <span className="taskbar-dot" />}
            {unreadCount > 0 && <div className="taskbar-unread">{unreadCount}</div>}
          </div>
        </div>
        <div className="taskbar-right">
          <div className="taskbar-tray"><Wifi size={14} /><Volume2 size={14} /><Battery size={14} /></div>
          {isUsernameSet && <div className="taskbar-user" onClick={handleNickChange} title="Kullanıcı Adını Değiştir"><User size={12} /><span>{username}</span></div>}
          <div className="taskbar-clock"><span className="clock-time">{format(time, 'HH:mm')}</span><span className="clock-date">{format(time, 'dd.MM.yyyy')}</span></div>
        </div>
      </div>
    </div>
  );
}
