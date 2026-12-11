import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { logVisit } from './lib/visit';

logVisit('tumble');

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
