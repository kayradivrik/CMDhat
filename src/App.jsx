import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Terminal, Minus, X, Square, Maximize2, Wifi, Battery, Volume2, Search, 
  User, Image, RefreshCw, Users, Calendar as CalendarIcon, Settings, 
  ChevronRight, Lock, Eye, Monitor, Info, CreditCard, ShieldCheck,
  Globe, ChevronLeft, Home, MoreHorizontal
} from 'lucide-react';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay } from 'date-fns';
import { tr } from 'date-fns/locale';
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
const BROWSER_W = 1000, BROWSER_H = 650;
const SETTINGS_W = 900, SETTINGS_H = 600;

// ── Components ───────────────────────────────────────────────────────────────

const TrayPopover = ({ title, children, onClose }) => (
  <motion.div className="tray-popover" initial={{ opacity: 0, y: 20, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 20, scale: 0.95 }} transition={{ duration: 0.15 }} onClick={e => e.stopPropagation()}>
    <div className="popover-header"><span>{title}</span><X size={14} onClick={onClose} className="cursor-pointer hover:text-red-500" /></div>
    <div className="popover-content">{children}</div>
  </motion.div>
);

const Calendar = () => {
  const [currDate] = useState(new Date());
  const monthStart = startOfMonth(currDate);
  const days = eachDayOfInterval({ start: monthStart, end: endOfMonth(currDate) });
  return (
    <div className="calendar-widget">
      <div className="calendar-header">{format(currDate, 'MMMM yyyy', { locale: tr })}</div>
      <div className="calendar-grid">
        {['Pz', 'Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct'].map(d => <div key={d} className="day-name">{d}</div>)}
        {days.map(d => <div key={d.toString()} className={`day ${isSameDay(d, new Date()) ? 'today' : ''}`}>{format(d, 'd')}</div>)}
      </div>
    </div>
  );
};

// ── Main App ────────────────────────────────────────────────────────────────

export default function App() {
  const [booting, setBooting] = useState(true);
  const handleBootFinish = useCallback(() => setBooting(false), []);
  const [time, setTime] = useState(new Date());
  const [wallpaperId, setWallpaperId] = useState('dark-teal');

  // Window states
  const [isCmdOpen, setIsCmdOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isBrowserOpen, setIsBrowserOpen] = useState(false);
  const [isBrowserMinimized, setIsBrowserMinimized] = useState(false);
  
  // Z-Index Management
  const [activeWin, setActiveWin] = useState('cmd'); // 'cmd', 'settings', 'browser'

  // Popover states
  const [activePopover, setActivePopover] = useState(null); 
  
  // Window geometry
  const [cmdRect, setCmdRect] = useState({ x: 200, y: 100, w: DEFAULT_W, h: DEFAULT_H });
  const [settingsRect, setSettingsRect] = useState({ x: 150, y: 80, w: SETTINGS_W, h: SETTINGS_H });
  const [browserRect, setBrowserRect] = useState({ x: 50, y: 50, w: BROWSER_W, h: BROWSER_H });
  const preMaxRect = useRef(null);

  // Browser state
  const [urlInput, setUrlInput] = useState('https://www.google.com/search?igu=1');
  const [currentUrl, setCurrentUrl] = useState('https://www.google.com/search?igu=1');

  // Chat state
  const [username, setUsername] = useState('');
  const [isUsernameSet, setIsUsernameSet] = useState(false);
  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState('');
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [typingUsers, setTypingUsers] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [connStatus, setConnStatus] = useState('disconnected'); // 'disconnected', 'connecting', 'connected', 'error'

  // UI state
  const [ctxMenu, setCtxMenu] = useState({ visible: false, x: 0, y: 0 });
  const [dialog, setDialog] = useState(null);
  const [nickInput, setNickInput] = useState('');

  const dragState = useRef({ dragging: false, startX: 0, startY: 0, origX: 0, origY: 0 });
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  const playNotification = useCallback(() => {
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.type = 'sine'; osc.frequency.setValueAtTime(880, audioCtx.currentTime);
      gain.gain.setValueAtTime(0, audioCtx.currentTime);
      gain.gain.linearRampToValueAtTime(0.1, audioCtx.currentTime + 0.01);
      gain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 0.1);
      osc.start(); osc.stop(audioCtx.currentTime + 0.1);
    } catch(e) {}
  }, []);

  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isCmdOpen, isUsernameSet]);

  useEffect(() => {
    if (isCmdOpen && !isMinimized) {
      setTimeout(() => inputRef.current?.focus(), 120);
      setUnreadCount(0);
    }
  }, [isCmdOpen, isMinimized]);

  useEffect(() => {
    if (!isUsernameSet || !username) return;
    
    setConnStatus('connecting');
    setMessages(prev => [...prev, { type: 'system', text: `Bağlantı kuruluyor: ${SOCKET_URL}...`, id: Date.now() }]);

    const sock = io(SOCKET_URL, {
      reconnectionAttempts: 5,
      timeout: 10000,
    });
    
    setSocket(sock);

    sock.on('connect', () => {
      setConnStatus('connected');
      sock.emit('set_username', username);
      setMessages(prev => [...prev, { type: 'system', text: `Microsoft Windows [Version 10.0.22631.3155]\n(c) Microsoft Corporation. Tüm hakları saklıdır.\n\nBağlantı başarılı: ${username}`, id: Date.now() }]);
    });

    sock.on('connect_error', (err) => {
      setConnStatus('error');
      setMessages(prev => [...prev, { type: 'system', text: `⚠️ Bağlantı hatası: ${err.message}\nSunucuya ulaşılamıyor: ${SOCKET_URL}. \nVercel'de çalışırken VITE_SOCKET_URL ayarlandığından emin olun.`, id: Date.now() }]);
    });

    sock.on('disconnect', () => {
      setConnStatus('disconnected');
    });

    sock.on('receive_message', data => {
      setMessages(prev => [...prev, { ...data, id: Date.now() + Math.random() }]);
      if (isMinimized || !isCmdOpen) { setUnreadCount(prev => prev + 1); playNotification(); }
      else if (data.username !== username) playNotification();
    });

    sock.on('system_message', data => setMessages(prev => [...prev, { type: 'system', text: data.text, id: Date.now() + Math.random() }]));
    sock.on('update_users', users => setOnlineUsers(users));
    sock.on('user_typing', ({ username: tUser, isTyping }) => setTypingUsers(prev => isTyping ? Array.from(new Set([...prev, tUser])) : prev.filter(u => u !== tUser)));
    
    return () => sock.close();
  }, [isUsernameSet, username, isMinimized, isCmdOpen, playNotification]);

  useEffect(() => {
    const closeAll = () => { setCtxMenu(m => ({ ...m, visible: false })); setActivePopover(null); };
    window.addEventListener('click', closeAll); return () => window.removeEventListener('click', closeAll);
  }, []);

  // ── Handlers ───────────────────────────────────────────────────────────────

  const onDrag = (e, rect, setRect, winId) => {
    if (isMaximized && winId === 'cmd') return;
    e.preventDefault(); setActiveWin(winId);
    const ds = dragState.current;
    ds.startX = e.clientX; ds.startY = e.clientY; ds.origX = rect.x; ds.origY = rect.y;
    const onMove = ev => setRect(r => ({ ...r, x: ds.origX + ev.clientX - ds.startX, y: ds.origY + ev.clientY - ds.startY }));
    const onUp = () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
    window.addEventListener('mousemove', onMove); window.addEventListener('mouseup', onUp);
  };

  const onResize = (e, edge, rect, setRect) => {
    e.preventDefault(); e.stopPropagation();
    const startX = e.clientX, startY = e.clientY;
    const { x: ox, y: oy, w: ow, h: oh } = rect;
    const onMove = ev => {
      const dx = ev.clientX - startX, dy = ev.clientY - startY;
      let nx = ox, ny = oy, nw = ow, nh = oh;
      if (edge.includes('e')) nw = Math.max(MIN_W, ow + dx);
      if (edge.includes('s')) nh = Math.max(MIN_H, oh + dy);
      if (edge.includes('w')) { nw = Math.max(MIN_W, ow - dx); if (nw > MIN_W) nx = ox + dx; }
      if (edge.includes('n')) { nh = Math.max(MIN_H, oh - dy); if (nh > MIN_H) ny = oy + dy; }
      setRect({ x: nx, y: ny, w: nw, h: nh });
    };
    const onUp = () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
    window.addEventListener('mousemove', onMove); window.addEventListener('mouseup', onUp);
  };

  const handleBrowserSearch = (e) => {
    if (e.key === 'Enter') {
      let val = urlInput.trim();
      if (!val.startsWith('http')) val = `https://www.google.com/search?q=${encodeURIComponent(val)}&igu=1`;
      setCurrentUrl(val); setUrlInput(val);
    }
  };

  const handleSystemAction = (action) => {
    if (action === 'reboot') setBooting(true);
    setDialog(null);
  };

  if (booting) return <BootScreen onFinish={handleBootFinish} />;

  const currentWallpaper = WALLPAPERS.find(w => w.id === wallpaperId) || WALLPAPERS[0];
  const getWinStyle = (rect, isMax, winId) => ({
    ...(isMax ? { left: 0, top: 0, width: '100vw', height: `calc(100vh - 48px)` } : { left: rect.x, top: rect.y, width: rect.w, height: rect.h }),
    zIndex: activeWin === winId ? 1000 : 500
  });

  return (
    <div className="desktop" style={currentWallpaper.style} onContextMenu={e => { e.preventDefault(); setCtxMenu({ visible: true, x: e.clientX, y: e.clientY }); }}>
      <div className="desktop-overlay" />

      {/* ── Icons ─────────────────────────────────────────── */}
      <div className="desktop-icons">
        <div className="icon-wrapper" onDoubleClick={() => { setIsCmdOpen(true); setIsMinimized(false); setActiveWin('cmd'); }}>
          <Terminal size={38} color="#16c60c" />
          <span className="icon-label">CMD Chat</span>
        </div>
        <div className="icon-wrapper" onDoubleClick={() => { setIsBrowserOpen(true); setIsBrowserMinimized(false); setActiveWin('browser'); }}>
          <Globe size={38} color="#00C1FF" />
          <span className="icon-label">Internet</span>
        </div>
        <div className="icon-wrapper" onDoubleClick={() => { setIsSettingsOpen(true); setActiveWin('settings'); }}>
          <Settings size={38} color="#0078D7" />
          <span className="icon-label">Ayarlar</span>
        </div>
      </div>

      {/* ── CMD Window ─────────────────────────────────────── */}
      <AnimatePresence>
        {isCmdOpen && !isMinimized && (
          <motion.div onMouseDown={() => setActiveWin('cmd')} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className={`cmd-window ${isMaximized ? 'cmd-maximized' : ''}`} style={getWinStyle(cmdRect, isMaximized, 'cmd')}>
            {!isMaximized && ['n','s','e','w','ne','nw','se','sw'].map(edge => <div key={edge} className={`resize-handle resize-${edge}`} onMouseDown={e => onResize(e, edge, cmdRect, setCmdRect)} />)}
            <div className="cmd-header" onMouseDown={e => onDrag(e, cmdRect, setCmdRect, 'cmd')} onDoubleClick={() => setIsMaximized(!isMaximized)}>
              <div className="cmd-title"><Terminal size={14} color="#16c60c" /><span>{isUsernameSet ? `${username} @ Chat` : 'Sistem Giriş'}</span></div>
              <div className="cmd-controls-wrapper" onMouseDown={e => e.stopPropagation()}>
                <div className="cmd-btn" onClick={() => setIsMinimized(true)}><Minus size={14} /></div>
                <div className="cmd-btn" onClick={() => setIsMaximized(!isMaximized)}>{isMaximized ? <Maximize2 size={13} /> : <Square size={12} />}</div>
                <div className="cmd-btn close" onClick={() => setIsCmdOpen(false)}><X size={14} /></div>
              </div>
            </div>
            <div className="cmd-body" onClick={() => inputRef.current?.focus()}>
              {messages.map(msg => <div key={msg.id} className="cmd-line">{msg.type==='system' ? <span className="text-gray">{msg.text}</span> : <><span className="text-gray">[{format(new Date(msg.timestamp), 'HH:mm')}]</span> <span className={msg.username===username?'text-green':'text-blue'}>{msg.username}</span> <span className="text-white">&gt; {msg.message}</span></>}</div>)}
              {typingUsers.length > 0 && <div className="cmd-line text-gray italic">{typingUsers.join(', ')} yazıyor...</div>}
              <div className="cmd-input-container">
                <span className="cmd-prompt">{!isUsernameSet ? 'C:\\Giris>' : `C:\\Users\\${username}>`}</span>
                <input ref={inputRef} className="cmd-input" value={inputValue} onChange={e => setInputValue(e.target.value)} onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    const v = inputValue.trim(); if (!v) return; setInputValue('');
                    if (v === 'matrix') setMessages(p => [...p, { type: 'system', text: 'Rabbit hole is deep... Matrix v1.0', id: Date.now() }]);
                    else if (v === 'cls' || v === 'clear') setMessages([{ type: 'system', text: 'Ekran temizlendi.', id: Date.now() }]);
                    else if (!isUsernameSet) { if(v.length<2)return; setUsername(v); setIsUsernameSet(true); }
                    else {
                      if (socket?.connected) {
                        socket.emit('send_message', { type: 'chat', username, message: v, timestamp: new Date().toISOString() });
                      } else {
                        setMessages(p => [...p, { type: 'system', text: '⚠️ Mesaj gönderilemedi. Sunucu bağlantısı yok.', id: Date.now() }]);
                      }
                    }
                  }
                }} />
              </div>
              <div ref={messagesEndRef} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Browser Window ──────────────────────────────────── */}
      <AnimatePresence>
        {isBrowserOpen && !isBrowserMinimized && (
          <motion.div onMouseDown={() => setActiveWin('browser')} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }} className="browser-window" style={getWinStyle(browserRect, false, 'browser')}>
             <div className="browser-header" onMouseDown={e => onDrag(e, browserRect, setBrowserRect, 'browser')}>
               <div className="browser-title-area"><Globe size={14} color="#00C1FF" /><span>Microsoft Edge</span></div>
               <div className="cmd-controls-wrapper" onMouseDown={e => e.stopPropagation()}>
                 <div className="cmd-btn" onClick={() => setIsBrowserMinimized(true)}><Minus size={14} /></div>
                 <div className="cmd-btn close" onClick={() => setIsBrowserOpen(false)}><X size={14} /></div>
               </div>
             </div>
             <div className="browser-nav">
                <div className="nav-btns"><ChevronLeft size={18} /><RefreshCw size={14} onClick={() => setCurrentUrl(currentUrl + ' ')} /></div>
                <div className="address-bar"><Search size={14} /><input value={urlInput} onChange={e => setUrlInput(e.target.value)} onKeyDown={handleBrowserSearch} /></div>
                <div className="nav-btns"><Home size={18} onClick={() => { setCurrentUrl('https://www.google.com/search?igu=1'); setUrlInput('google.com'); }} /></div>
             </div>
             <div className="browser-content"><iframe src={currentUrl} title="browser" /></div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Settings Window ─────────────────────────────────── */}
      <AnimatePresence>
        {isSettingsOpen && (
          <motion.div onMouseDown={() => setActiveWin('settings')} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="settings-window" style={getWinStyle(settingsRect, false, 'settings')}>
            <div className="settings-header" onMouseDown={e => onDrag(e, settingsRect, setSettingsRect, 'settings')}>
              <div className="flex items-center gap-2"><Settings size={14} /><span>Sistem Ayarları</span></div>
              <div className="settings-controls" onMouseDown={e => e.stopPropagation()}><X size={16} onClick={() => setIsSettingsOpen(false)} className="cursor-pointer" /></div>
            </div>
            <div className="settings-content">
              <div className="settings-sidebar">
                <div className="sidebar-item active"><Monitor size={16} /> Sistem</div>
                <div className="sidebar-item" onClick={() => { setDialog({ type: 'wallpaper' }); setIsSettingsOpen(false); }}><Image size={16} /> Kişiselleştirme</div>
                <div className="sidebar-item" onClick={() => handleSystemAction('reboot')}><RefreshCw size={16} /> Yeniden Başlat</div>
              </div>
              <div className="settings-main">
                <h2>Cihaz Bilgileri</h2>
                <div className="settings-card"><ShieldCheck color="#16c60c" /> <div><b>Güvenlik</b><p>Windows Defender aktif.</p></div></div>
                <div className="settings-card mt-4"><Info color="#0078D7" /> <div><b>Sürüm</b><p>CMDhat OS v2.0.4 (Vercel Edition)</p></div></div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Tray Popovers ──────────────────────────────────── */}
      <AnimatePresence>
        {activePopover === 'calendar' && <TrayPopover title="Takvim" onClose={() => setActivePopover(null)}><Calendar /></TrayPopover>}
        {activePopover === 'wifi' && <TrayPopover title="Bağlantılar" onClose={() => setActivePopover(null)}><div className="wifi-list"><div className="wifi-item active"><Wifi size={14} /> CMD_NET <Lock size={12} /></div><div className="wifi-item"><Wifi size={14} /> Guest_Access</div></div></TrayPopover>}
        {activePopover === 'battery' && <TrayPopover title="Güç" onClose={() => setActivePopover(null)}><div className="battery-info"><b>%88 Dolu</b><p>Prizde değil.</p></div></TrayPopover>}
      </AnimatePresence>

      {/* ── Context Menu ──────────────────────────────────── */}
      <AnimatePresence>
        {ctxMenu.visible && (
          <motion.div className="context-menu" style={{ left: ctxMenu.x, top: ctxMenu.y }} onClick={e => e.stopPropagation()}>
            <div className="context-menu-item" onClick={() => { setDialog({ type: 'wallpaper' }); setCtxMenu({visible:false}); }}><Image size={14} /> Arka Plan</div>
            <div className="context-menu-item" onClick={() => { setIsSettingsOpen(true); setCtxMenu({visible:false}); }}><Settings size={14} /> Ayarları Aç</div>
            <div className="context-menu-separator" />
            <div className="context-menu-item" onClick={() => window.location.reload()}><RefreshCw size={14} /> Yenile</div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {dialog?.type === 'wallpaper' && (
          <div className="custom-dialog-overlay" onClick={() => setDialog(null)}>
            <div className="custom-dialog wallpaper-dialog" onClick={e=>e.stopPropagation()}>
              <h3>Duvar Kağıdı Özelleştir</h3>
              <div className="wallpaper-grid">{WALLPAPERS.map(w => <div key={w.id} className={`wallpaper-thumb ${w.id===wallpaperId?'selected':''}`} style={w.style} onClick={() => {setWallpaperId(w.id); setDialog(null);}} />)}</div>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* ── Taskbar ───────────────────────────────────────── */}
      <div className="taskbar" onContextMenu={e => e.stopPropagation()}>
        <div className="taskbar-start"><div className="taskbar-item start-btn">🪟</div></div>
        <div className="taskbar-center">
          <div className={`taskbar-item ${isCmdOpen ? 'active' : ''}`} onClick={() => { if(isCmdOpen) setIsMinimized(!isMinimized); else setIsCmdOpen(true); setActiveWin('cmd'); }}><Terminal size={20} color="#16c60c" />{isCmdOpen && <span className="taskbar-dot" />} {unreadCount > 0 && <div className="taskbar-unread">{unreadCount}</div>}</div>
          <div className={`taskbar-item ${isBrowserOpen ? 'active' : ''}`} onClick={() => { if(isBrowserOpen) setIsBrowserMinimized(!isBrowserMinimized); else setIsBrowserOpen(true); setActiveWin('browser'); }}><Globe size={20} color="#00C1FF" />{isBrowserOpen && <span className="taskbar-dot" />}</div>
          <div className={`taskbar-item ${isSettingsOpen ? 'active' : ''}`} onClick={() => { setIsSettingsOpen(!isSettingsOpen); if(!isSettingsOpen) setActiveWin('settings'); }}><Settings size={20} color="#0078D7" />{isSettingsOpen && <span className="taskbar-dot" />}</div>
        </div>
        <div className="taskbar-right">
          <div className="taskbar-tray">
            <div className="tray-icon" onClick={(e) => { e.stopPropagation(); setActivePopover('wifi'); }}><Wifi size={14} /></div>
            <div className="tray-icon" onClick={(e) => { e.stopPropagation(); setActivePopover('battery'); }}><Battery size={14} /></div>
          </div>
          <div className="taskbar-clock" onClick={(e) => { e.stopPropagation(); setActivePopover('calendar'); }}>
            <span className="clock-time">{format(time, 'HH:mm')}</span>
            <span className="clock-date">{format(time, 'dd.MM')}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
