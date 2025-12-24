import React from 'react';
import ReactDOM from 'react-dom/client';
import AgentDashboard from './agent-app.jsx';

const root = document.getElementById("agent-root");
if (root) {
  ReactDOM.createRoot(root).render(
    <React.StrictMode>
      <AgentDashboard />
    </React.StrictMode>
  );
} else {
  console.error('Agent root element not found!');
}