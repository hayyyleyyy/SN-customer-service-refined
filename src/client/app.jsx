import React, { useState, useEffect, useRef, useMemo } from 'react';
import { ChatService } from './services/ChatService.js';
import { value } from './utils/fields.js';
import RealtimeClock from './components/RealtimeClock.jsx';

export default function App() {
  const [isStarted, setIsStarted] = useState(false);
  const [customerInfo, setCustomerInfo] = useState({
    name: '',
    email: '',
    subject: ''
  });
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [chatMode, setChatMode] = useState('ai'); // 'ai' or 'agent'
  const [agentRequest, setAgentRequest] = useState(null);
  const [conversation, setConversation] = useState(null);
  const [showRatingModal, setShowRatingModal] = useState(null);
  const [connectedAgent, setConnectedAgent] = useState(null);
  
  const messagesEndRef = useRef(null);
  const chatService = useMemo(() => new ChatService(), []);
  const pollInterval = useRef(null);

  // 안전한 날짜 파싱 함수
  const safeParseDate = (dateValue) => {
    if (!dateValue) return new Date();
    
    try {
      // ServiceNow 날짜 형식을 처리
      let dateString = dateValue;
      if (typeof dateValue === 'object' && dateValue.display_value) {
        dateString = dateValue.display_value;
      } else if (typeof dateValue === 'object' && dateValue.value) {
        dateString = dateValue.value;
      }
      
      if (!dateString) return new Date();
      
      // 일반적인 ServiceNow 날짜 형식들 처리
      const date = new Date(dateString);
      
      // 유효한 날짜인지 확인
      if (isNaN(date.getTime())) {
        console.warn('Invalid date string:', dateString);
        return new Date();
      }
      
      return date;
    } catch (error) {
      console.error('Error parsing date:', error, dateValue);
      return new Date();
    }
  };

  // 상담사 연결 요청 후 또는 상담사 모드일 때 실시간 폴링
  useEffect(() => {
    if (conversation && (agentRequest || chatMode === 'agent')) {
      const pollMessages = async () => {
        try {
          // 메시지 폴링 - 최신 메시지가 하단에 표시되도록 정렬
          const latestMessages = await chatService.getMessages(value(conversation.sys_id));
          const sortedMessages = latestMessages
            .map(msg => ({
              id: value(msg.sys_id),
              text: value(msg.message || msg.text),
              sender: value(msg.sender_type),
              timestamp: safeParseDate(value(msg.sent_at) || value(msg.sys_created_on)),
              senderName: value(msg.sender_name),
              canRate: value(msg.sender_type) === 'assistant' && chatMode === 'ai'
            }))
            .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime()); // 오래된 것부터 최신 순으로 (최신이 하단)

          setMessages(sortedMessages);

          // 상담사 연결 상태 확인
          if (agentRequest && chatMode !== 'agent') {
            const requestStatus = await chatService.getAgentRequestStatus(value(conversation.sys_id));
            
            if (requestStatus) {
              setAgentRequest(requestStatus);
              
              // 상담사가 연결되었는지 확인
              if (value(requestStatus.status) === 'in_progress') {
                setChatMode('agent');
                setConnectedAgent({
                  name: value(requestStatus.assigned_agent) || '상담사',
                  connectedAt: new Date()
                });

                // 상담사 연결 완료 메시지 추가 (한번만)
                const connectionMessage = {
                  id: 'agent-connected-' + Date.now(),
                  text: `상담사가 연결되었습니다! 이제 전문 상담사와 실시간으로 대화하실 수 있습니다.`,
                  sender: 'system',
                  timestamp: new Date(),
                  senderName: 'System',
                  canRate: false
                };

                // 시스템 메시지 DB에 저장
                await chatService.sendMessage({
                  conversation: value(conversation.sys_id),
                  message: connectionMessage.text,
                  sender_name: 'System',
                  sender_type: 'system'
                });
              }
            }
          }
        } catch (error) {
          console.error('Error polling messages:', error);
        }
      };

      pollMessages(); // 즉시 실행
      pollInterval.current = setInterval(pollMessages, 2000); // 2초마다 폴링

      return () => {
        if (pollInterval.current) {
          clearInterval(pollInterval.current);
        }
      };
    }
  }, [conversation, agentRequest, chatMode, chatService]);

  const startChat = async () => {
    if (!customerInfo.name || !customerInfo.email || !customerInfo.subject) {
      alert('모든 필드를 입력해주세요!');
      return;
    }
    
    try {
      // 대화 생성
      const newConversation = await chatService.createConversation({
        customer_name: customerInfo.name,
        customer_email: customerInfo.email,
        subject: customerInfo.subject,
        status: 'open',
        is_active: true
      });

      setConversation(newConversation);

      // 환영 메시지
      const welcomeMsg = await chatService.sendMessage({
        conversation: value(newConversation.sys_id),
        message: `안녕하세요 ${customerInfo.name}님! AI 고객지원 어시스턴트입니다. "${customerInfo.subject}" 관련해서 도움을 드리겠습니다.`,
        sender_name: 'AI Assistant',
        sender_type: 'assistant'
      });

      setMessages([{
        id: value(welcomeMsg.sys_id),
        text: `안녕하세요 ${customerInfo.name}님! AI 고객지원 어시스턴트입니다. "${customerInfo.subject}" 관련해서 도움을 드리겠습니다.`,
        sender: 'assistant',
        timestamp: new Date(),
        senderName: 'AI Assistant',
        canRate: true
      }]);
      
      setIsStarted(true);
    } catch (error) {
      console.error('Error starting chat:', error);
      alert('채팅 시작 중 오류가 발생했습니다.');
    }
  };

  const callGeminiAPI = async (message) => {
    const API_KEY = env.API_KEY;
    const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${API_KEY}`;

    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [{
            parts: [{
              text: `고객지원 담당자로서 친절하고 도움이 되는 답변을 해주세요. 고객 이름: ${customerInfo.name}, 문의 주제: ${customerInfo.subject}, 메시지: ${message}`
            }]
          }],
        })
      });

      if (!response.ok) {
        throw new Error(`API 호출 실패: ${response.status}`);
      }

      const data = await response.json();
      return data.candidates[0].content.parts[0].text;
    } catch (error) {
      console.error('Gemini API 오류:', error);
      return '죄송합니다. 일시적인 오류가 발생했습니다. 다시 시도해주세요.';
    }
  };

  const sendMessage = async () => {
    if (!newMessage.trim() || isLoading) return;
    
    const messageText = newMessage.trim();
    setNewMessage('');
    setIsLoading(true);

    try {
      // 사용자 메시지 저장
      const userMsg = await chatService.sendMessage({
        conversation: value(conversation.sys_id),
        message: messageText,
        sender_name: customerInfo.name,
        sender_type: 'customer'
      });

      const userMessage = {
        id: value(userMsg.sys_id),
        text: messageText,
        sender: 'customer',
        timestamp: new Date(),
        senderName: customerInfo.name,
        canRate: false
      };

      // 메시지를 추가할 때도 정렬을 유지 (최신이 하단)
      setMessages(prev => [...prev, userMessage].sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime()));

      if (chatMode === 'ai') {
        // AI 응답
        const aiResponse = await callGeminiAPI(messageText);
        
        const assistantMsg = await chatService.sendMessage({
          conversation: value(conversation.sys_id),
          message: aiResponse,
          sender_name: 'AI Assistant',
          sender_type: 'assistant'
        });

        const assistantMessage = {
          id: value(assistantMsg.sys_id),
          text: aiResponse,
          sender: 'assistant',
          timestamp: new Date(),
          senderName: 'AI Assistant',
          canRate: true
        };
        
        // AI 응답도 정렬을 유지 (최신이 하단)
        setMessages(prev => [...prev, assistantMessage].sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime()));
      }
      // 상담사 모드에서는 폴링으로 상담사 응답을 기다림
    } catch (error) {
      console.error('Error sending message:', error);
      alert('메시지 전송 중 오류가 발생했습니다.');
    } finally {
      setIsLoading(false);
    }
  };

  const rateMessage = (messageId, isPositive) => {
    if (!isPositive) {
      setShowRatingModal(messageId);
    } else {
      // 긍정적 평가는 바로 저장
      console.log('Positive rating for message:', messageId);
      setMessages(prev => prev.map(msg => 
        msg.id === messageId 
          ? { ...msg, rating: 'positive', canRate: false }
          : msg
      ));
    }
  };

  const requestAgent = async (reason, rating) => {
    try {
      setIsLoading(true);
      
      const agentReq = await chatService.requestAgent({
        conversation: value(conversation.sys_id),
        customer_name: customerInfo.name,
        customer_email: customerInfo.email,
        subject: customerInfo.subject,
        ai_satisfaction_rating: rating,
        reason_for_agent: reason,
        status: 'pending',
        requested_at: new Date().toISOString(),
        priority: rating <= 2 ? 1 : 3
      });

      setAgentRequest(agentReq);
      setShowRatingModal(null);
      
      // 상담사 연결 요청 메시지 추가
      const systemMsg = await chatService.sendMessage({
        conversation: value(conversation.sys_id),
        message: '상담사 연결을 요청했습니다. 잠시만 기다려주세요...',
        sender_name: 'System',
        sender_type: 'system'
      });

      const systemMessage = {
        id: value(systemMsg.sys_id),
        text: '상담사 연결을 요청했습니다. 잠시만 기다려주세요...',
        sender: 'system',
        timestamp: new Date(),
        senderName: 'System',
        canRate: false
      };

      // 시스템 메시지도 정렬을 유지 (최신이 하단)
      setMessages(prev => [...prev, systemMessage].sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime()));

    } catch (error) {
      console.error('Error requesting agent:', error);
      alert('상담사 연결 요청 중 오류가 발생했습니다.');
    } finally {
      setIsLoading(false);
    }
  };

  const resetChat = () => {
    if (confirm('채팅을 다시 시작하시겠습니까?')) {
      setIsStarted(false);
      setMessages([]);
      setCustomerInfo({ name: '', email: '', subject: '' });
      setNewMessage('');
      setChatMode('ai');
      setAgentRequest(null);
      setConversation(null);
      setConnectedAgent(null);
      if (pollInterval.current) {
        clearInterval(pollInterval.current);
      }
    }
  };

  const formatTime = (date) => {
    try {
      if (!date || !(date instanceof Date)) {
        return '';
      }
      
      if (isNaN(date.getTime())) {
        return '';
      }
      
      return date.toLocaleTimeString('ko-KR', { 
        hour: '2-digit', 
        minute: '2-digit',
        hour12: false 
      });
    } catch (error) {
      console.error('Error formatting time:', error);
      return '';
    }
  };

  const getStatusMessage = () => {
    if (!agentRequest) return null;
    
    const status = value(agentRequest.status);
    switch (status) {
      case 'pending':
        return '🕐 상담사 연결 대기 중...';
      case 'assigned':
        return '👤 상담사가 배정되었습니다.';
      case 'in_progress':
        return `💬 ${connectedAgent?.name || '상담사'}와 대화 중`;
      default:
        return null;
    }
  };

  return (
    <div style={{ 
      height: '100vh', 
      display: 'flex', 
      flexDirection: 'column',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      background: chatMode === 'agent' 
        ? 'linear-gradient(135deg, #28a745 0%, #20c997 100%)'
        : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
    }}>
      {/* 헤더 */}
      <div style={{
        background: 'rgba(255, 255, 255, 0.95)',
        backdropFilter: 'blur(10px)',
        padding: '20px',
        borderBottom: '1px solid rgba(255, 255, 255, 0.2)',
        textAlign: 'center',
        boxShadow: '0 2px 20px rgba(0,0,0,0.1)'
      }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '10px'
        }}>
          <div style={{ flex: 1 }}></div>
          
          <h1 style={{ 
            margin: 0, 
            color: chatMode === 'agent' ? '#28a745' : '#667eea', 
            fontSize: '28px',
            fontWeight: '700',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '10px',
            flex: 1
          }}>
            {chatMode === 'agent' ? '👨‍💼 상담사 연결됨' : '🤖 AI 고객지원 채팅'}
          </h1>
          
          <div style={{ flex: 1, display: 'flex', justifyContent: 'flex-end' }}>
            <RealtimeClock 
              format="compact"
              showSeconds={true}
              showDate={true}
              prefix="🕐"
              style={{
                background: chatMode === 'agent' 
                  ? 'linear-gradient(135deg, #28a745 0%, #20c997 100%)'
                  : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                color: 'white',
                fontSize: '14px',
                fontWeight: '600',
                padding: '8px 16px',
                borderRadius: '10px',
                border: 'none',
                boxShadow: chatMode === 'agent'
                  ? '0 4px 15px rgba(40, 167, 69, 0.3)'
                  : '0 4px 15px rgba(102, 126, 234, 0.3)',
                fontFamily: 'monospace'
              }}
            />
          </div>
        </div>
        
        <p style={{ 
          margin: '8px 0 0 0', 
          color: '#666',
          fontSize: '14px'
        }}>
          {chatMode === 'agent' 
            ? `전문 상담사 ${connectedAgent?.name || ''}가 도움을 드립니다` 
            : '실시간 AI 어시스턴트가 도움을 드립니다'}
        </p>
        
        {/* 상담사 연결 상태 */}
        {getStatusMessage() && (
          <div style={{
            marginTop: '10px',
            padding: '8px 16px',
            background: chatMode === 'agent' 
              ? 'rgba(40, 167, 69, 0.1)' 
              : 'rgba(255, 193, 7, 0.1)',
            color: chatMode === 'agent' ? '#28a745' : '#856404',
            borderRadius: '20px',
            fontSize: '12px',
            fontWeight: '600',
            display: 'inline-block'
          }}>
            {getStatusMessage()}
          </div>
        )}
      </div>

      {/* 메인 채팅 영역 */}
      <div style={{ 
        flex: 1, 
        display: 'flex', 
        flexDirection: 'column',
        maxWidth: '800px',
        margin: '0 auto',
        width: '100%',
        padding: '20px',
        boxSizing: 'border-box'
      }}>
        
        <div style={{
          background: 'rgba(255, 255, 255, 0.95)',
          backdropFilter: 'blur(10px)',
          borderRadius: '20px',
          boxShadow: '0 10px 40px rgba(0,0,0,0.1)',
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
          overflow: 'hidden'
        }}>
          
          {!isStarted ? (
            /* 시작 화면 */
            <div style={{ 
              padding: '40px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              flex: 1
            }}>
              <div style={{
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                borderRadius: '50%',
                width: '100px',
                height: '100px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '40px',
                marginBottom: '30px',
                boxShadow: '0 10px 30px rgba(102, 126, 234, 0.3)'
              }}>
                🎧
              </div>

              <h2 style={{ 
                textAlign: 'center', 
                color: '#333',
                marginBottom: '10px',
                fontSize: '24px',
                fontWeight: '600'
              }}>
                AI 고객지원에 문의하세요
              </h2>
              
              <p style={{ 
                textAlign: 'center', 
                color: '#666',
                marginBottom: '40px',
                fontSize: '16px',
                lineHeight: '1.5'
              }}>
                언제든지 도움을 드릴 준비가 되어있습니다.<br/>
                아래 정보를 입력하고 채팅을 시작해보세요.
              </p>

              <div style={{ width: '100%', maxWidth: '400px' }}>
                <div style={{ marginBottom: '20px' }}>
                  <label style={{ 
                    display: 'block', 
                    marginBottom: '8px', 
                    fontWeight: '600',
                    color: '#333',
                    fontSize: '14px'
                  }}>
                    이름 *
                  </label>
                  <input
                    type="text"
                    value={customerInfo.name}
                    onChange={(e) => setCustomerInfo({...customerInfo, name: e.target.value})}
                    placeholder="이름을 입력하세요"
                    style={{
                      width: '100%',
                      padding: '15px 20px',
                      border: '2px solid #e1e5e9',
                      borderRadius: '12px',
                      fontSize: '16px',
                      boxSizing: 'border-box',
                      transition: 'border-color 0.3s',
                      background: '#f8f9fa'
                    }}
                    onFocus={(e) => e.target.style.borderColor = '#667eea'}
                    onBlur={(e) => e.target.style.borderColor = '#e1e5e9'}
                  />
                </div>
                
                <div style={{ marginBottom: '20px' }}>
                  <label style={{ 
                    display: 'block', 
                    marginBottom: '8px', 
                    fontWeight: '600',
                    color: '#333',
                    fontSize: '14px'
                  }}>
                    이메일 *
                  </label>
                  <input
                    type="email"
                    value={customerInfo.email}
                    onChange={(e) => setCustomerInfo({...customerInfo, email: e.target.value})}
                    placeholder="이메일을 입력하세요"
                    style={{
                      width: '100%',
                      padding: '15px 20px',
                      border: '2px solid #e1e5e9',
                      borderRadius: '12px',
                      fontSize: '16px',
                      boxSizing: 'border-box',
                      transition: 'border-color 0.3s',
                      background: '#f8f9fa'
                    }}
                    onFocus={(e) => e.target.style.borderColor = '#667eea'}
                    onBlur={(e) => e.target.style.borderColor = '#e1e5e9'}
                  />
                </div>
                
                <div style={{ marginBottom: '30px' }}>
                  <label style={{ 
                    display: 'block', 
                    marginBottom: '8px', 
                    fontWeight: '600',
                    color: '#333',
                    fontSize: '14px'
                  }}>
                    문의 주제 *
                  </label>
                  <input
                    type="text"
                    value={customerInfo.subject}
                    onChange={(e) => setCustomerInfo({...customerInfo, subject: e.target.value})}
                    placeholder="무엇을 도와드릴까요?"
                    style={{
                      width: '100%',
                      padding: '15px 20px',
                      border: '2px solid #e1e5e9',
                      borderRadius: '12px',
                      fontSize: '16px',
                      boxSizing: 'border-box',
                      transition: 'border-color 0.3s',
                      background: '#f8f9fa'
                    }}
                    onFocus={(e) => e.target.style.borderColor = '#667eea'}
                    onBlur={(e) => e.target.style.borderColor = '#e1e5e9'}
                  />
                </div>
                
                <button
                  onClick={startChat}
                  style={{
                    width: '100%',
                    padding: '15px',
                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    color: 'white',
                    border: 'none',
                    borderRadius: '12px',
                    fontSize: '18px',
                    fontWeight: '600',
                    cursor: 'pointer',
                    transition: 'transform 0.2s, box-shadow 0.2s',
                    boxShadow: '0 4px 15px rgba(102, 126, 234, 0.4)'
                  }}
                  onMouseOver={(e) => {
                    e.target.style.transform = 'translateY(-2px)';
                    e.target.style.boxShadow = '0 6px 20px rgba(102, 126, 234, 0.6)';
                  }}
                  onMouseOut={(e) => {
                    e.target.style.transform = 'translateY(0)';
                    e.target.style.boxShadow = '0 4px 15px rgba(102, 126, 234, 0.4)';
                  }}
                >
                  🚀 AI 채팅 시작하기
                </button>
              </div>
            </div>
          ) : (
            /* 채팅 화면 */
            <>
              {/* 채팅 헤더 */}
              <div style={{
                padding: '20px',
                borderBottom: '1px solid #e1e5e9',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '50%',
                    background: chatMode === 'agent' 
                      ? 'linear-gradient(135deg, #28a745 0%, #20c997 100%)'
                      : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '18px'
                  }}>
                    {chatMode === 'agent' ? '👨‍💼' : '🤖'}
                  </div>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '600' }}>
                      {chatMode === 'agent' ? (connectedAgent?.name || '상담사') : 'AI 어시스턴트'}
                    </h3>
                    <p style={{ margin: 0, fontSize: '12px', color: '#666' }}>
                      온라인 • {customerInfo.name}님과 대화 중
                    </p>
                    {chatMode === 'agent' && connectedAgent && (
                      <p style={{ margin: '2px 0 0 0', fontSize: '10px', color: '#28a745' }}>
                        연결됨: {formatTime(connectedAgent.connectedAt)}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  onClick={resetChat}
                  style={{
                    background: '#f8f9fa',
                    border: '1px solid #e1e5e9',
                    color: '#666',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    fontSize: '12px'
                  }}
                >
                  새로운 채팅
                </button>
              </div>

              {/* 메시지 영역 - 최신 메시지가 하단에 표시 */}
              <div style={{
                flex: 1,
                overflowY: 'auto',
                padding: '20px',
                background: '#f8f9fa'
              }}>
                {messages.map((msg) => (
                  <div key={msg.id}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: msg.sender === 'customer' ? 'flex-end' : 'flex-start',
                        marginBottom: '16px'
                      }}
                    >
                      <div style={{
                        maxWidth: '70%',
                        padding: '12px 16px',
                        borderRadius: msg.sender === 'customer' ? '20px 20px 4px 20px' : '20px 20px 20px 4px',
                        background: msg.sender === 'customer' 
                          ? 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' 
                          : msg.sender === 'system'
                          ? 'linear-gradient(135deg, #ffc107 0%, #fd7e14 100%)'
                          : msg.sender === 'agent'
                          ? 'linear-gradient(135deg, #28a745 0%, #20c997 100%)'
                          : 'white',
                        color: msg.sender === 'customer' || msg.sender === 'system' || msg.sender === 'agent' ? 'white' : '#333',
                        boxShadow: msg.sender === 'customer' || msg.sender === 'system' || msg.sender === 'agent'
                          ? '0 4px 12px rgba(102, 126, 234, 0.3)' 
                          : '0 2px 8px rgba(0,0,0,0.1)',
                        border: msg.sender !== 'customer' && msg.sender !== 'system' && msg.sender !== 'agent' ? '1px solid #e1e5e9' : 'none',
                        wordWrap: 'break-word',
                        lineHeight: '1.4'
                      }}>
                        <div>{msg.text}</div>
                        <div style={{
                          fontSize: '11px',
                          opacity: 0.7,
                          marginTop: '4px',
                          textAlign: msg.sender === 'customer' ? 'right' : 'left'
                        }}>
                          {msg.senderName} • {formatTime(msg.timestamp)}
                        </div>
                      </div>
                    </div>
                    
                    {/* AI 응답 평가 버튼 (AI 모드일 때만) */}
                    {msg.canRate && !msg.rating && chatMode === 'ai' && (
                      <div style={{
                        display: 'flex',
                        justifyContent: 'flex-start',
                        gap: '8px',
                        marginTop: '-8px',
                        marginBottom: '16px',
                        marginLeft: '16px'
                      }}>
                        <button
                          onClick={() => rateMessage(msg.id, true)}
                          style={{
                            background: 'white',
                            border: '1px solid #e1e5e9',
                            borderRadius: '20px',
                            padding: '4px 12px',
                            fontSize: '12px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                        >
                          👍 도움됨
                        </button>
                        <button
                          onClick={() => rateMessage(msg.id, false)}
                          style={{
                            background: 'white',
                            border: '1px solid #e1e5e9',
                            borderRadius: '20px',
                            padding: '4px 12px',
                            fontSize: '12px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                        >
                          👎 상담사 연결
                        </button>
                      </div>
                    )}
                  </div>
                ))}
                
                {/* 로딩 인디케이터 */}
                {isLoading && (
                  <div style={{
                    display: 'flex',
                    justifyContent: 'flex-start',
                    marginBottom: '16px'
                  }}>
                    <div style={{
                      padding: '12px 16px',
                      borderRadius: '20px 20px 20px 4px',
                      background: 'white',
                      border: '1px solid #e1e5e9',
                      boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <div style={{
                          display: 'flex',
                          gap: '4px'
                        }}>
                          {[0, 1, 2].map(i => (
                            <div
                              key={i}
                              style={{
                                width: '8px',
                                height: '8px',
                                borderRadius: '50%',
                                background: chatMode === 'agent' ? '#28a745' : '#667eea',
                                animation: `pulse 1.4s infinite ${i * 0.2}s`
                              }}
                            />
                          ))}
                        </div>
                        <span style={{ fontSize: '14px', color: '#666' }}>
                          {chatMode === 'agent' ? '상담사가 답변을 준비 중입니다...' : 'AI가 답변을 준비 중입니다...'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
                
                {/* 메시지 개수 표시 */}
                <div style={{
                  textAlign: 'center',
                  padding: '10px',
                  fontSize: '12px',
                  color: '#999',
                  background: 'rgba(255,255,255,0.8)',
                  borderRadius: '10px',
                  margin: '10px 0'
                }}>
                  📝 총 {messages.length}개 메시지 (최신 메시지가 하단에 표시됩니다)
                </div>
                
                <div ref={messagesEndRef} />
              </div>

              {/* 입력 영역 */}
              <div style={{
                padding: '20px',
                borderTop: '1px solid #e1e5e9',
                background: 'white'
              }}>
                <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-end' }}>
                  <textarea
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    onKeyPress={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        sendMessage();
                      }
                    }}
                    placeholder="메시지를 입력하세요... (Enter로 전송)"
                    disabled={isLoading}
                    rows="1"
                    style={{
                      flex: 1,
                      padding: '12px 16px',
                      border: '2px solid #e1e5e9',
                      borderRadius: '20px',
                      resize: 'none',
                      fontSize: '16px',
                      lineHeight: '1.4',
                      maxHeight: '120px',
                      minHeight: '44px',
                      fontFamily: 'inherit',
                      background: '#f8f9fa'
                    }}
                    onFocus={(e) => e.target.style.borderColor = chatMode === 'agent' ? '#28a745' : '#667eea'}
                    onBlur={(e) => e.target.style.borderColor = '#e1e5e9'}
                  />
                  <button
                    onClick={sendMessage}
                    disabled={!newMessage.trim() || isLoading}
                    style={{
                      width: '44px',
                      height: '44px',
                      borderRadius: '50%',
                      background: (!newMessage.trim() || isLoading) 
                        ? '#ccc' 
                        : chatMode === 'agent'
                        ? 'linear-gradient(135deg, #28a745 0%, #20c997 100%)'
                        : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                      color: 'white',
                      border: 'none',
                      cursor: (!newMessage.trim() || isLoading) ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '18px',
                      transition: 'transform 0.2s',
                      flexShrink: 0
                    }}
                    onMouseOver={(e) => {
                      if (!(!newMessage.trim() || isLoading)) {
                        e.target.style.transform = 'scale(1.05)';
                      }
                    }}
                    onMouseOut={(e) => {
                      e.target.style.transform = 'scale(1)';
                    }}
                  >
                    {isLoading ? '⏳' : '🚀'}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* 평가 모달 */}
      {showRatingModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          background: 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }}>
          <div style={{
            background: 'white',
            padding: '30px',
            borderRadius: '20px',
            width: '90%',
            maxWidth: '400px',
            boxShadow: '0 20px 60px rgba(0, 0, 0, 0.3)'
          }}>
            <h3 style={{ margin: '0 0 20px 0', textAlign: 'center' }}>
              상담사 연결 요청
            </h3>
            <p style={{ margin: '0 0 20px 0', color: '#666', textAlign: 'center' }}>
              AI 응답이 도움이 되지 않았나요?<br/>
              상담사와 연결해드리겠습니다.
            </p>
            
            <div style={{ marginBottom: '20px' }}>
              <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600' }}>
                AI 응답 평가 (1-5점)
              </label>
              <select 
                id="rating" 
                style={{
                  width: '100%',
                  padding: '10px',
                  border: '1px solid #ddd',
                  borderRadius: '8px'
                }}
              >
                <option value="1">1점 - 매우 불만족</option>
                <option value="2">2점 - 불만족</option>
                <option value="3">3점 - 보통</option>
                <option value="4">4점 - 만족</option>
                <option value="5">5점 - 매우 만족</option>
              </select>
            </div>
            
            <div style={{ marginBottom: '20px' }}>
              <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600' }}>
                상담사 연결 이유
              </label>
              <textarea
                id="reason"
                placeholder="어떤 부분에서 추가 도움이 필요한지 알려주세요..."
                rows="3"
                style={{
                  width: '100%',
                  padding: '10px',
                  border: '1px solid #ddd',
                  borderRadius: '8px',
                  resize: 'none',
                  boxSizing: 'border-box'
                }}
              />
            </div>
            
            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                onClick={() => setShowRatingModal(null)}
                style={{
                  flex: 1,
                  padding: '12px',
                  background: '#f8f9fa',
                  border: '1px solid #ddd',
                  borderRadius: '8px',
                  cursor: 'pointer'
                }}
              >
                취소
              </button>
              <button
                onClick={() => {
                  const rating = parseInt(document.getElementById('rating').value);
                  const reason = document.getElementById('reason').value;
                  requestAgent(reason, rating);
                }}
                style={{
                  flex: 1,
                  padding: '12px',
                  background: 'linear-gradient(135deg, #28a745 0%, #20c997 100%)',
                  color: 'white',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontWeight: '600'
                }}
              >
                상담사 연결
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 0.4; }
          50% { opacity: 1; }
        }
      `}</style>
    </div>
  );
}