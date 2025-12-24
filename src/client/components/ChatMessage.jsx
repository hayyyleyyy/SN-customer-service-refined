import React from 'react';
import { display, value } from '../utils/fields.js';
import './ChatMessage.css';

export default function ChatMessage({ message }) {
  const messageText = display(message.message);
  const senderName = display(message.sender_name);
  const senderType = display(message.sender_type);
  const createdAt = display(message.created || message.sys_created_on);
  
  const isCustomer = senderType === 'customer';
  const isSystem = senderType === 'system';
  
  const formatTime = (dateTimeString) => {
    if (!dateTimeString) return '';
    try {
      const date = new Date(dateTimeString);
      return date.toLocaleTimeString('ko-KR', { 
        hour: '2-digit', 
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      });
    } catch (e) {
      return '';
    }
  };

  if (isSystem) {
    return (
      <div className="message system-message">
        <div className="system-content">
          <span className="system-icon">ℹ️</span>
          <span className="system-text">{messageText}</span>
        </div>
        <div className="message-time">{formatTime(createdAt)}</div>
      </div>
    );
  }

  return (
    <div className={`message ${isCustomer ? 'customer-message' : 'agent-message'}`}>
      <div className="message-bubble">
        <div className="message-text">{messageText}</div>
        <div className="message-footer">
          <span className="sender-name">{senderName}</span>
          <span className="message-time">{formatTime(createdAt)}</span>
        </div>
      </div>
    </div>
  );
}