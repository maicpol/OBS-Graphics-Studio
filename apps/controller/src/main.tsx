import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { OutputRenderer } from './components/monitors/OutputRenderer';
import { BibleOutputRenderer } from './components/monitors/BibleOutputRenderer';
import './index.css';

const pathname = window.location.pathname;
const isBibleOutputRoute = pathname.startsWith('/bible-output');
const isOutputRoute = pathname.startsWith('/output');

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {isBibleOutputRoute ? <BibleOutputRenderer /> : isOutputRoute ? <OutputRenderer /> : <App />}
  </React.StrictMode>
);
