import { useEffect } from 'react';
import { motion } from 'framer-motion';
import './BootScreen.css';

export default function BootScreen({ onFinish }) {
  useEffect(() => {
    const t = setTimeout(onFinish, 3400);
    return () => clearTimeout(t);
  }, [onFinish]);

  return (
    <motion.div
      className="boot-screen"
      exit={{ opacity: 0 }}
      transition={{ duration: 0.7, ease: 'easeInOut' }}
    >
      {/* Windows Logo */}
      <motion.div
        className="boot-logo"
        initial={{ opacity: 0, scale: 0.6 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.2, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      >
        <svg viewBox="0 0 88 88" width="72" height="72">
          <path
            fill="white"
            d="M0,12.402l35.687-4.86l0.016,34.423l-35.67-0.203L0,12.402z
               M35.67,46.154l0.021,34.254l-35.67-4.834V46.541L35.67,46.154z
               M88.006,3.618v38.16l-47.534,0.06l-0.031-35.48L88.006,3.618z
               M88.006,46.154v38.204l-47.535-6.529l0.031-35.918L88.006,46.154z"
          />
        </svg>
      </motion.div>

      {/* Windows-style dot spinner */}
      <motion.div
        className="boot-dots"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.7, duration: 0.4 }}
      >
        {[0, 1, 2, 3, 4].map(i => (
          <div key={i} className="boot-dot" style={{ animationDelay: `${i * 0.16}s` }} />
        ))}
      </motion.div>

      {/* Progress bar */}
      <div className="boot-progress-track">
        <motion.div
          className="boot-progress-fill"
          initial={{ width: '0%' }}
          animate={{ width: '100%' }}
          transition={{ delay: 0.5, duration: 2.4, ease: [0.4, 0, 0.6, 1] }}
        />
      </div>

      {/* Brand */}
      <motion.span
        className="boot-brand"
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.4 }}
        transition={{ delay: 1, duration: 0.8 }}
      >
        cmdhat v1.0
      </motion.span>
    </motion.div>
  );
}
