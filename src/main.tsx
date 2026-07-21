import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// Prevent HMR WebSocket connection failure messages from popping up as crash overlays
if (typeof window !== 'undefined') {
  const isWebSocketError = (err: any): boolean => {
    if (!err) return false;
    try {
      const str = (err.message || err.description || String(err)).toLowerCase();
      if (str.includes('websocket') || str.includes('ws://') || str.includes('wss://') || str.includes('web socket')) {
        return true;
      }
    } catch (e) {}
    if (err.target && (err.target instanceof WebSocket || (err.target.constructor && err.target.constructor.name === 'WebSocket'))) {
      return true;
    }
    return false;
  };

  window.addEventListener('unhandledrejection', (event) => {
    if (isWebSocketError(event.reason) || isWebSocketError(event)) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, true);

  window.addEventListener('error', (event) => {
    if (isWebSocketError(event.error) || isWebSocketError(event.message) || isWebSocketError(event)) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, true);
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

