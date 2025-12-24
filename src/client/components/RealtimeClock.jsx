import React, { useState, useEffect } from 'react';

/**
 * 실시간 시계 컴포넌트
 * 현재 날짜와 시간을 초 단위로 실시간 업데이트
 */
export default function RealtimeClock({ 
  style = {}, 
  format = 'full', // 'full', 'time', 'compact'
  className = '',
  showSeconds = true,
  showDate = true,
  prefix = '🕐',
  updateInterval = 1000 // 1초마다 업데이트
}) {
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, updateInterval);

    return () => clearInterval(timer);
  }, [updateInterval]);

  const formatTime = (date) => {
    switch (format) {
      case 'time':
        return date.toLocaleTimeString('ko-KR', { 
          hour: '2-digit', 
          minute: '2-digit',
          second: showSeconds ? '2-digit' : undefined,
          hour12: false 
        });
      
      case 'compact':
        const timeStr = date.toLocaleTimeString('ko-KR', { 
          hour: '2-digit', 
          minute: '2-digit',
          second: showSeconds ? '2-digit' : undefined,
          hour12: false 
        });
        const dateStr = date.toLocaleDateString('ko-KR', {
          month: '2-digit',
          day: '2-digit'
        });
        return showDate ? `${dateStr} ${timeStr}` : timeStr;
      
      case 'full':
      default:
        return date.toLocaleString('ko-KR', {
          year: showDate ? 'numeric' : undefined,
          month: showDate ? '2-digit' : undefined,
          day: showDate ? '2-digit' : undefined,
          hour: '2-digit',
          minute: '2-digit',
          second: showSeconds ? '2-digit' : undefined,
          hour12: false
        });
    }
  };

  const defaultStyle = {
    fontFamily: 'monospace',
    fontSize: '14px',
    color: '#333',
    padding: '4px 8px',
    borderRadius: '4px',
    background: 'rgba(255, 255, 255, 0.8)',
    border: '1px solid #e0e0e0',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    ...style
  };

  return (
    <div 
      className={className} 
      style={defaultStyle}
      title={`현재 시간: ${formatTime(currentTime)}`}
    >
      {prefix && <span style={{ fontSize: '12px' }}>{prefix}</span>}
      <span>{formatTime(currentTime)}</span>
    </div>
  );
}