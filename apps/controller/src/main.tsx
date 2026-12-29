import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { OutputRenderer } from './components/monitors/OutputRenderer';
import './index.css';

const isOutputRoute = window.location.pathname.startsWith('/output');

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {isOutputRoute ? <OutputRenderer /> : <App />}
  </React.StrictMode>
);
