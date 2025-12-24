import React, { useState, useEffect, useRef, useMemo } from 'react';
import { ChatService } from './services/ChatService.js';
import { value, display } from './utils/fields.js';


export default function AgentDashboard() {
  const [pendingRequests, setPendingRequests] = useState([]);
  const [activeChats, setActiveChats] = useState([]);
  const [currentChat, setCurrentChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [agentInfo, setAgentInfo] = useState({
    name: '',
    email: '',
    userId: '',
    userName: '',
    status: 'available'
  });
  const [isLoading, setIsLoading] = useState(false);
  const [userInfoLoaded, setUserInfoLoaded] = useState(false);
  const [activeTab, setActiveTab] = useState('pending');
  
  const chatService = useMemo(() => new ChatService(), []);
  const pollInterval = useRef(null);

  // 정확한 날짜 파싱 및 정렬을 위한 함수 - 생성날짜로 정렬 (최신이 하단)
  const parseAndSortMessages = (messagesData) => {
    return messagesData
      .map(msg => {
        // sys_created_on 필드를 우선 사용하고, 없으면 sent_at 사용
        const createdAtValue = display(msg.sys_created_on) || value(msg.sys_created_on) || display(msg.sent_at) || value(msg.sent_at);
        let timestamp;
        
        try {
          if (createdAtValue) {
            // ServiceNow 날짜 형식 파싱
            timestamp = new Date(createdAtValue);
            if (isNaN(timestamp.getTime())) {
              timestamp = new Date();
            }
          } else {
            timestamp = new Date();
          }
        } catch (error) {
          console.error('Error parsing timestamp:', error);
          timestamp = new Date();
        }
        
        return {
          id: value(msg.sys_id),
          text: display(msg.message),
          sender: display(msg.sender_type),
          senderName: display(msg.sender_name),
          timestamp: timestamp,
          created: createdAtValue, // 생성날짜 필드 추가
          rawTimestamp: createdAtValue // 디버깅용
        };
      })
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime()); // 오래된 것부터 최신 순으로 정렬 (최신이 하단)
  };

  // 사용자 정보 로드
  useEffect(() => {
    const loadUserInfo = () => {
      try {
        if (window.g_user) {
          const displayName = window.g_user.firstName && window.g_user.lastName 
            ? `${window.g_user.firstName} ${window.g_user.lastName}`
            : window.g_user.userName || '상담사';
            
          setAgentInfo(prev => ({
            ...prev,
            name: displayName,
            email: window.g_user.email || '',
            userId: window.g_user.userID || '',
            userName: window.g_user.userName || ''
          }));
          setUserInfoLoaded(true);
        } else {
          setAgentInfo(prev => ({
            ...prev,
            name: '상담사',
            email: 'agent@company.com',
            userId: 'agent_001',
            userName: 'agent'
          }));
          setUserInfoLoaded(true);
        }
      } catch (error) {
        console.error('Error loading user info:', error);
        setAgentInfo(prev => ({
          ...prev,
          name: '상담사',
          email: 'agent@company.com',
          userId: 'agent_001',
          userName: 'agent'
        }));
        setUserInfoLoaded(true);
      }
    };

    if (document.readyState === 'complete') {
      loadUserInfo();
    } else {
      window.addEventListener('load', loadUserInfo);
      return () => window.removeEventListener('load', loadUserInfo);
    }
  }, []);

  // 실시간 폴링
  useEffect(() => {
    if (!userInfoLoaded) return;

    const pollData = async () => {
      try {
        await loadPendingRequests();
        await loadActiveChats();
        
        if (currentChat) {
          await loadMessages(currentChat.conversationId);
        }
      } catch (error) {
        console.error('Error polling data:', error);
      }
    };

    pollData();
    pollInterval.current = setInterval(pollData, 2000);

    return () => {
      if (pollInterval.current) {
        clearInterval(pollInterval.current);
      }
    };
  }, [currentChat, chatService, userInfoLoaded]);

  const loadPendingRequests = async () => {
    try {
      const response = await fetch('/api/now/table/x_mecr_customer_se_agent_request?sysparm_query=status=pending^ORDERBYDEScpriority,requested_at&sysparm_display_value=all', {
        headers: {
          'Accept': 'application/json',
          'X-UserToken': window.g_ck
        }
      });

      if (response.ok) {
        const data = await response.json();
        setPendingRequests(data.result || []);
      }
    } catch (error) {
      console.error('Error loading pending requests:', error);
    }
  };

  const loadActiveChats = async () => {
    try {
      const response = await fetch('/api/now/table/x_mecr_customer_se_agent_request?sysparm_query=status=in_progress^assigned_agent=' + agentInfo.userId + '^ORDERBYDEScconnected_at&sysparm_display_value=all', {
        headers: {
          'Accept': 'application/json',
          'X-UserToken': window.g_ck
        }
      });

      if (response.ok) {
        const data = await response.json();
        setActiveChats(data.result || []);
      }
    } catch (error) {
      console.error('Error loading active chats:', error);
    }
  };

  const loadMessages = async (conversationId) => {
    try {
      // 생성날짜 기준으로 정렬하기 위해 ORDER BY sys_created_on (ASC) 사용 - 오래된 것부터
      const query = `conversation=${conversationId}^ORDERBYsys_created_on`;
      const response = await fetch(`/api/now/table/x_mecr_customer_se_chat_message?sysparm_query=${query}&sysparm_display_value=all`, {
        headers: {
          'Accept': 'application/json',
          'X-UserToken': window.g_ck
        }
      });

      if (response.ok) {
        const data = await response.json();
        const sortedMessages = parseAndSortMessages(data.result || []);
        setMessages(sortedMessages);
        
        // 디버깅용 로그
        console.log('Messages loaded and sorted by created date (oldest to newest):', sortedMessages.map(m => ({
          id: m.id,
          sender: m.sender,
          created: m.created,
          time: m.timestamp.toISOString(),
          text: m.text.substring(0, 50)
        })));
      }
    } catch (error) {
      console.error('Error loading messages:', error);
    }
  };

  const acceptRequest = async (request) => {
    try {
      setIsLoading(true);
      
      await fetch(`/api/now/table/x_mecr_customer_se_agent_request/${value(request.sys_id)}?sysparm_display_value=all`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'X-UserToken': window.g_ck
        },
        body: JSON.stringify({
          status: 'in_progress',
          assigned_agent: agentInfo.userId,
          connected_at: new Date().toISOString()
        })
      });

      await chatService.updateConversationStatus(display(request.conversation.value), 'in_progress');

      await chatService.sendMessage({
        conversation: display(request.conversation.value),
        message: `안녕하세요! 상담사 ${agentInfo.name}입니다. "${display(request.subject)}" 관련해서 도움을 드리겠습니다.`,
        sender_name: agentInfo.name,
        sender_type: 'agent'
      });

      const chatInfo = {
        requestId: value(request.sys_id),
        conversationId: display(request.conversation.value),
        customerName: display(request.customer_name),
        customerEmail: display(request.customer_email),
        subject: display(request.subject),
        aiRating: display(request.ai_satisfaction_rating),
        reason: display(request.reason_for_agent)
      };

      setCurrentChat(chatInfo);
      setActiveTab('active');
      setAgentInfo(prev => ({ ...prev, status: 'busy' }));
      
    } catch (error) {
      console.error('Error accepting request:', error);
      alert('요청 수락 중 오류가 발생했습니다.');
    } finally {
      setIsLoading(false);
    }
  };

  const selectActiveChat = (chatRequest) => {
    const chatInfo = {
      requestId: value(chatRequest.sys_id),
      conversationId: display(chatRequest.conversation.value),
      customerName: display(chatRequest.customer_name),
      customerEmail: display(chatRequest.customer_email),
      subject: display(chatRequest.subject),
      aiRating: display(chatRequest.ai_satisfaction_rating),
      reason: display(chatRequest.reason_for_agent)
    };
    setCurrentChat(chatInfo);
  };

  const rejectRequest = async (request) => {
    if (!confirm('이 요청을 거절하시겠습니까?')) return;

    try {
      await fetch(`/api/now/table/x_mecr_customer_se_agent_request/${value(request.sys_id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'X-UserToken': window.g_ck
        },
        body: JSON.stringify({
          status: 'cancelled'
        })
      });

      await chatService.sendMessage({
        conversation: display(request.conversation.value),
        message: '죄송합니다. 현재 모든 상담사가 다른 고객을 응대 중입니다. 잠시 후 다시 요청해 주세요.',
        sender_name: 'System',
        sender_type: 'system'
      });

    } catch (error) {
      console.error('Error rejecting request:', error);
      alert('요청 거절 중 오류가 발생했습니다.');
    }
  };

  const sendMessage = async () => {
    if (!newMessage.trim() || !currentChat || isLoading) return;

    const messageText = newMessage.trim();
    setNewMessage('');
    setIsLoading(true);

    try {
      await chatService.sendMessage({
        conversation: currentChat.conversationId,
        message: messageText,
        sender_name: agentInfo.name,
        sender_type: 'agent'
      });
    } catch (error) {
      console.error('Error sending message:', error);
      alert('메시지 전송 중 오류가 발생했습니다.');
    } finally {
      setIsLoading(false);
    }
  };

  const endChat = async (chatToEnd = currentChat) => {
    if (!chatToEnd || !confirm('채팅을 종료하시겠습니까?')) return;

    try {
      await fetch(`/api/now/table/x_mecr_customer_se_agent_request/${chatToEnd.requestId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'X-UserToken': window.g_ck
        },
        body: JSON.stringify({
          status: 'completed'
        })
      });

      await chatService.sendMessage({
        conversation: chatToEnd.conversationId,
        message: '채팅이 종료되었습니다. 이용해 주셔서 감사합니다.',
        sender_name: 'System',
        sender_type: 'system'
      });

      await chatService.updateConversationStatus(chatToEnd.conversationId, 'closed');

      if (currentChat && currentChat.requestId === chatToEnd.requestId) {
        setCurrentChat(null);
        setMessages([]);
      }

      const remainingChats = activeChats.filter(chat => value(chat.sys_id) !== chatToEnd.requestId);
      if (remainingChats.length === 0) {
        setAgentInfo(prev => ({ ...prev, status: 'available' }));
      }

    } catch (error) {
      console.error('Error ending chat:', error);
      alert('채팅 종료 중 오류가 발생했습니다.');
    }
  };

  const changeStatus = (newStatus) => {
    setAgentInfo(prev => ({ ...prev, status: newStatus }));
  };

  // 수동 스크롤을 위한 함수
  const scrollToBottom = () => {
    const messagesContainer = document.getElementById('messages-container');
    if (messagesContainer) {
      messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }
  };

  const formatTime = (date) => {
    try {
      if (!date || !(date instanceof Date) || isNaN(date.getTime())) {
        return '';
      }
      return date.toLocaleTimeString('ko-KR', { 
        hour: '2-digit', 
        minute: '2-digit',
        second: '2-digit', // 초 단위까지 표시
        hour12: false 
      });
    } catch (error) {
      console.error('Error formatting time:', error);
      return '';
    }
  };

  const formatDateTime = (dateString) => {
    try {
      if (!dateString) return '';
      const date = new Date(dateString);
      return date.toLocaleString('ko-KR', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      });
    } catch (error) {
      console.error('Error formatting date time:', error);
      return '';
    }
  };



  const getPriorityColor = (priority) => {
    switch (parseInt(priority)) {
      case 1: return '#dc3545';
      case 2: return '#fd7e14';
      case 3: return '#ffc107';
      case 4: return '#28a745';
      case 5: return '#6c757d';
      default: return '#ffc107';
    }
  };

  const getPriorityText = (priority) => {
    switch (parseInt(priority)) {
      case 1: return '매우 높음';
      case 2: return '높음';
      case 3: return '보통';
      case 4: return '낮음';
      case 5: return '매우 낮음';
      default: return '보통';
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'available': return '#4ade80';
      case 'busy': return '#fbbf24';
      case 'offline': return '#f87171';
      default: return '#6b7280';
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case 'available': return '대기 중';
      case 'busy': return '상담 중';
      case 'offline': return '오프라인';
      default: return '알 수 없음';
    }
  };

  const getCurrentTime = () => {
    return new Date().toLocaleString('ko-KR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });
  };

  if (!userInfoLoaded) {
    return (
      <div style={{
        height: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '48px', marginBottom: '20px' }}>⏳</div>
          <h3>사용자 정보를 로드하는 중...</h3>
        </div>
      </div>
    );
  }

  return (
    <div style={{ 
      height: '100vh', 
      display: 'flex',
      flexDirection: 'column',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      background: '#f8f9fa'
    }}>
      {/* 상단 헤더 */}
      <div style={{
        background: 'linear-gradient(135deg, #28a745 0%, #20c997 100%)',
        color: 'white',
        padding: '16px 24px',
        boxShadow: '0 2px 10px rgba(0,0,0,0.1)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
          <h1 style={{ 
            margin: 0, 
            fontSize: '24px', 
            fontWeight: '700',
            display: 'flex',
            alignItems: 'center',
            gap: '10px'
          }}>
            👨‍💼 상담사 대시보드
          </h1>


          
          <div style={{
            background: 'rgba(255, 255, 255, 0.15)',
            backdropFilter: 'blur(10px)',
            padding: '8px 16px',
            borderRadius: '20px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '14px'
          }}>
            <div style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              background: getStatusColor(agentInfo.status)
            }} />
            {getStatusText(agentInfo.status)}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
          {/* 상태 변경 버튼들 */}
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={() => changeStatus('available')}
              style={{
                background: agentInfo.status === 'available' ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.1)',
                border: '1px solid rgba(255,255,255,0.3)',
                color: 'white',
                padding: '4px 12px',
                borderRadius: '12px',
                cursor: 'pointer',
                fontSize: '12px',
                fontWeight: '500'
              }}
            >
              🟢 대기
            </button>
            <button
              onClick={() => changeStatus('busy')}
              style={{
                background: agentInfo.status === 'busy' ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.1)',
                border: '1px solid rgba(255,255,255,0.3)',
                color: 'white',
                padding: '4px 12px',
                borderRadius: '12px',
                cursor: 'pointer',
                fontSize: '12px',
                fontWeight: '500'
              }}
            >
              🟡 바쁨
            </button>
            <button
              onClick={() => changeStatus('offline')}
              style={{
                background: agentInfo.status === 'offline' ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.1)',
                border: '1px solid rgba(255,255,255,0.3)',
                color: 'white',
                padding: '4px 12px',
                borderRadius: '12px',
                cursor: 'pointer',
                fontSize: '12px',
                fontWeight: '500'
              }}
            >
              🔴 오프라인
            </button>
          </div>

          {/* 로그인 정보 */}
          <div style={{
            background: 'rgba(255, 255, 255, 0.15)',
            backdropFilter: 'blur(10px)',
            padding: '12px 20px',
            borderRadius: '12px',
            display: 'flex',
            alignItems: 'center',
            gap: '12px'
          }}>
            <div style={{
              width: '40px',
              height: '40px',
              borderRadius: '50%',
              background: 'rgba(255, 255, 255, 0.2)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '18px',
              fontWeight: 'bold'
            }}>
              {agentInfo.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <div style={{ 
                fontSize: '16px', 
                fontWeight: '600',
                marginBottom: '2px'
              }}>
                {agentInfo.name}
              </div>
              <div style={{ 
                fontSize: '12px', 
                opacity: 0.9,
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}>
                <span>📧 {agentInfo.email}</span>
                <span>•</span>
                <span>🆔 {agentInfo.userName}</span>
              </div>
            </div>
          </div>

          {/* 현재 시간 */}
          <div style={{
            background: 'rgba(255, 255, 255, 0.1)',
            padding: '8px 12px',
            borderRadius: '8px',
            fontSize: '12px',
            fontFamily: 'monospace'
          }}>
            🕐 {getCurrentTime()}
          </div>
        </div>
      </div>

      {/* 메인 콘텐츠 영역 */}
      <div style={{ 
        flex: 1, 
        display: 'flex',
        overflow: 'hidden'
      }}>
        {/* 사이드바 */}
        <div style={{
          width: '420px',
          background: 'white',
          borderRight: '1px solid #e1e5e9',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '2px 0 10px rgba(0,0,0,0.1)'
        }}>
          {/* 탭 헤더 */}
          <div style={{
            display: 'flex',
            borderBottom: '1px solid #e1e5e9',
            flexDirection: 'column',
            gap: '10px',
            padding: '10px 0'
          }}>

            
            <div style={{ display: 'flex' }}>
              <button
                onClick={() => setActiveTab('pending')}
                style={{
                  flex: 1,
                  padding: '16px',
                  background: activeTab === 'pending' ? '#28a745' : 'white',
                  color: activeTab === 'pending' ? 'white' : '#666',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: '600',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px'
                }}
              >
                ⏳ 대기 요청 ({pendingRequests.length})
              </button>
              <button
                onClick={() => setActiveTab('active')}
                style={{
                  flex: 1,
                  padding: '16px',
                  background: activeTab === 'active' ? '#28a745' : 'white',
                  color: activeTab === 'active' ? 'white' : '#666',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: '600',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px'
                }}
              >
                💬 진행 중 ({activeChats.length})
              </button>
            </div>
          </div>

          {/* 탭 콘텐츠 */}
          <div style={{
            flex: 1,
            overflowY: 'auto',
            padding: '10px'
          }}>
            {activeTab === 'pending' ? (
              /* 대기 중인 요청 */
              pendingRequests.length === 0 ? (
                <div style={{
                  textAlign: 'center',
                  padding: '40px 20px',
                  color: '#999'
                }}>
                  <div style={{ fontSize: '48px', marginBottom: '10px' }}>📭</div>
                  <p>새로운 요청이 없습니다</p>
                </div>
              ) : (
                pendingRequests.map((request) => (
                  <div
                    key={value(request.sys_id)}
                    style={{
                      background: 'white',
                      border: '1px solid #e1e5e9',
                      borderRadius: '12px',
                      padding: '16px',
                      marginBottom: '10px',
                      transition: 'all 0.2s',
                      boxShadow: '0 2px 4px rgba(0,0,0,0.05)'
                    }}
                  >
                    <div style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      marginBottom: '8px'
                    }}>
                      <div>
                        <h4 style={{ 
                          margin: '0 0 4px 0', 
                          fontSize: '16px', 
                          fontWeight: '600',
                          color: '#333'
                        }}>
                          👤 {display(request.customer_name)}
                        </h4>
                        <p style={{ 
                          margin: '0', 
                          fontSize: '12px', 
                          color: '#666'
                        }}>
                          📧 {display(request.customer_email)}
                        </p>
                      </div>
                      <div style={{
                        padding: '2px 8px',
                        borderRadius: '12px',
                        fontSize: '10px',
                        fontWeight: '600',
                        color: 'white',
                        background: getPriorityColor(display(request.priority))
                      }}>
                        {getPriorityText(display(request.priority))}
                      </div>
                    </div>

                    <p style={{ 
                      margin: '8px 0', 
                      fontSize: '14px', 
                      fontWeight: '500',
                      color: '#333'
                    }}>
                      📋 {display(request.subject)}
                    </p>

                    <div style={{
                      background: '#f8f9fa',
                      padding: '8px',
                      borderRadius: '6px',
                      marginBottom: '8px'
                    }}>
                      <p style={{ 
                        margin: '0', 
                        fontSize: '12px', 
                        color: '#666'
                      }}>
                        <strong>⭐ AI 평가:</strong> {display(request.ai_satisfaction_rating)}/5점
                      </p>
                      <p style={{ 
                        margin: '4px 0 0 0', 
                        fontSize: '12px', 
                        color: '#666'
                      }}>
                        <strong>💬 요청 이유:</strong> {display(request.reason_for_agent) || '없음'}
                      </p>
                    </div>

                    <div style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginTop: '12px'
                    }}>
                      <span style={{ fontSize: '10px', color: '#999' }}>
                        🕐 {formatDateTime(display(request.requested_at))}
                      </span>
                      
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button
                          onClick={() => rejectRequest(request)}
                          disabled={isLoading}
                          style={{
                            padding: '4px 8px',
                            fontSize: '10px',
                            border: '1px solid #dc3545',
                            background: 'white',
                            color: '#dc3545',
                            borderRadius: '4px',
                            cursor: 'pointer'
                          }}
                        >
                          ❌ 거절
                        </button>
                        <button
                          onClick={() => acceptRequest(request)}
                          disabled={isLoading}
                          style={{
                            padding: '4px 8px',
                            fontSize: '10px',
                            border: 'none',
                            background: '#28a745',
                            color: 'white',
                            borderRadius: '4px',
                            cursor: 'pointer'
                          }}
                        >
                          ✅ 수락
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )
            ) : (
              /* 진행 중인 상담 */
              activeChats.length === 0 ? (
                <div style={{
                  textAlign: 'center',
                  padding: '40px 20px',
                  color: '#999'
                }}>
                  <div style={{ fontSize: '48px', marginBottom: '10px' }}>💬</div>
                  <p>진행 중인 상담이 없습니다</p>
                </div>
              ) : (
                activeChats.map((chat) => (
                  <div
                    key={value(chat.sys_id)}
                    onClick={() => selectActiveChat(chat)}
                    style={{
                      background: currentChat?.requestId === value(chat.sys_id) ? '#e8f5e8' : 'white',
                      border: currentChat?.requestId === value(chat.sys_id) ? '2px solid #28a745' : '1px solid #e1e5e9',
                      borderRadius: '12px',
                      padding: '16px',
                      marginBottom: '10px',
                      cursor: 'pointer',
                      transition: 'all 0.2s',
                      boxShadow: currentChat?.requestId === value(chat.sys_id) 
                        ? '0 4px 12px rgba(40, 167, 69, 0.2)' 
                        : '0 2px 4px rgba(0,0,0,0.05)'
                    }}
                    onMouseOver={(e) => {
                      if (currentChat?.requestId !== value(chat.sys_id)) {
                        e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.15)';
                        e.currentTarget.style.transform = 'translateY(-1px)';
                      }
                    }}
                    onMouseOut={(e) => {
                      if (currentChat?.requestId !== value(chat.sys_id)) {
                        e.currentTarget.style.boxShadow = '0 2px 4px rgba(0,0,0,0.05)';
                        e.currentTarget.style.transform = 'translateY(0)';
                      }
                    }}
                  >
                    <div style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      marginBottom: '8px'
                    }}>
                      <div>
                        <h4 style={{ 
                          margin: '0 0 4px 0', 
                          fontSize: '16px', 
                          fontWeight: '600',
                          color: '#333'
                        }}>
                          👤 {display(chat.customer_name)}
                        </h4>
                        <p style={{ 
                          margin: '0', 
                          fontSize: '12px', 
                          color: '#666'
                        }}>
                          📧 {display(chat.customer_email)}
                        </p>
                      </div>
                      <div style={{
                        padding: '2px 8px',
                        borderRadius: '12px',
                        fontSize: '10px',
                        fontWeight: '600',
                        color: 'white',
                        background: '#28a745'
                      }}>
                        진행중
                      </div>
                    </div>

                    <p style={{ 
                      margin: '8px 0', 
                      fontSize: '14px', 
                      fontWeight: '500',
                      color: '#333'
                    }}>
                      📋 {display(chat.subject)}
                    </p>

                    <div style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginTop: '12px'
                    }}>
                      <span style={{ fontSize: '10px', color: '#999' }}>
                        연결됨: {formatDateTime(display(chat.connected_at))}
                      </span>
                      
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          const chatInfo = {
                            requestId: value(chat.sys_id),
                            conversationId: display(chat.conversation.value),
                            customerName: display(chat.customer_name),
                            customerEmail: display(chat.customer_email),
                            subject: display(chat.subject),
                            aiRating: display(chat.ai_satisfaction_rating),
                            reason: display(chat.reason_for_agent)
                          };
                          endChat(chatInfo);
                        }}
                        style={{
                          padding: '4px 8px',
                          fontSize: '10px',
                          border: 'none',
                          background: '#dc3545',
                          color: 'white',
                          borderRadius: '4px',
                          cursor: 'pointer'
                        }}
                      >
                        🔚 종료
                      </button>
                    </div>
                  </div>
                ))
              )
            )}
          </div>
        </div>

        {/* 메인 채팅 영역 */}
        <div style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          background: '#f8f9fa'
        }}>
          {!currentChat ? (
            /* 채팅 선택 안됨 */
            <div style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexDirection: 'column',
              color: '#666'
            }}>
              <div style={{ fontSize: '64px', marginBottom: '20px' }}>💬</div>
              <h3 style={{ margin: '0 0 10px 0' }}>채팅을 선택하세요</h3>
              <p style={{ margin: 0, fontSize: '14px', textAlign: 'center' }}>
                왼쪽에서 대기 중인 요청을 수락하거나<br/>
                진행 중인 상담을 선택하세요
              </p>
            </div>
          ) : (
            /* 활성 채팅 */
            <>
              {/* 채팅 헤더 */}
              <div style={{
                background: 'white',
                padding: '20px',
                borderBottom: '1px solid #e1e5e9',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{
                    width: '50px',
                    height: '50px',
                    borderRadius: '50%',
                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '20px',
                    color: 'white'
                  }}>
                    👤
                  </div>
                  <div>
                    <h3 style={{ margin: '0', fontSize: '18px', fontWeight: '600' }}>
                      {currentChat.customerName}
                    </h3>
                    <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#666' }}>
                      📧 {currentChat.customerEmail} • 📋 {currentChat.subject}
                    </p>
                    <p style={{ margin: '2px 0 0 0', fontSize: '10px', color: '#999' }}>
                      ⭐ AI 평가: {currentChat.aiRating}/5점 • 💬 {currentChat.reason}
                    </p>
                  </div>
                </div>
                
                <div style={{ display: 'flex', gap: '10px' }}>
                  <button
                    onClick={scrollToBottom}
                    style={{
                      background: '#f8f9fa',
                      border: '1px solid #e1e5e9',
                      color: '#666',
                      padding: '8px 12px',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      fontSize: '12px'
                    }}
                  >
                    ⬇️ 최신 메시지
                  </button>
                  <button
                    onClick={() => endChat()}
                    style={{
                      background: '#dc3545',
                      color: 'white',
                      border: 'none',
                      padding: '8px 16px',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      fontSize: '12px',
                      fontWeight: '500'
                    }}
                  >
                    🔚 채팅 종료
                  </button>
                </div>
              </div>

              {/* 메시지 영역 - 생성날짜 기준 정렬 (최신 메시지가 하단) */}
              <div 
                id="messages-container"
                style={{
                  flex: 1,
                  overflowY: 'auto',
                  padding: '20px',
                  background: 'linear-gradient(to bottom, #f8f9fa, #e9ecef)'
                }}
              >
                {messages.map((msg) => {
                  const isAgentMessage = msg.sender === 'agent';
                  const isCustomerMessage = msg.sender === 'customer';
                  const isSystemMessage = msg.sender === 'system';
                  
                  return (
                    <div
                      key={msg.id}
                      style={{
                        display: 'flex',
                        justifyContent: isAgentMessage ? 'flex-end' : 'flex-start',
                        marginBottom: '20px',
                        alignItems: 'flex-end',
                        gap: '12px',
                        width: '100%'
                      }}
                    >
                      {/* 왼쪽 아바타 (상담사가 아닌 메시지용) */}
                      {!isAgentMessage && (
                        <div style={{
                          width: '36px',
                          height: '36px',
                          borderRadius: '50%',
                          background: isCustomerMessage 
                            ? 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
                            : isSystemMessage
                            ? 'linear-gradient(135deg, #ffc107 0%, #fd7e14 100%)'
                            : 'linear-gradient(135deg, #6c757d 0%, #495057 100%)', // AI
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '16px',
                          color: 'white',
                          flexShrink: 0,
                          boxShadow: '0 2px 8px rgba(0,0,0,0.15)'
                        }}>
                          {isCustomerMessage ? '👤' : 
                           isSystemMessage ? '⚙️' : '🤖'}
                        </div>
                      )}

                      {/* 메시지 컨테이너 */}
                      <div style={{
                        maxWidth: '65%',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: isAgentMessage ? 'flex-end' : 'flex-start'
                      }}>
                        {/* 발신자 이름 */}
                        <div style={{
                          fontSize: '12px',
                          color: '#666',
                          marginBottom: '6px',
                          fontWeight: '500'
                        }}>
                          {msg.senderName}
                        </div>
                        
                        {/* 말풍선 */}
                        <div style={{
                          padding: '16px 20px',
                          borderRadius: isAgentMessage 
                            ? '25px 25px 6px 25px' 
                            : '25px 25px 25px 6px',
                          background: isAgentMessage 
                            ? 'linear-gradient(135deg, #28a745 0%, #20c997 100%)'
                            : isSystemMessage
                            ? 'linear-gradient(135deg, #ffc107 0%, #fd7e14 100%)'
                            : isCustomerMessage
                            ? 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
                            : '#ffffff', // AI 메시지
                          color: isAgentMessage || isSystemMessage || isCustomerMessage ? 'white' : '#333',
                          boxShadow: isAgentMessage 
                            ? '0 6px 20px rgba(40, 167, 69, 0.25)' 
                            : isSystemMessage
                            ? '0 6px 20px rgba(255, 193, 7, 0.25)'
                            : isCustomerMessage 
                            ? '0 6px 20px rgba(102, 126, 234, 0.25)'
                            : '0 4px 12px rgba(0,0,0,0.1)',
                          border: msg.sender === 'assistant' ? '2px solid #e1e5e9' : 'none',
                          wordWrap: 'break-word',
                          lineHeight: '1.5',
                          fontSize: '15px',
                          position: 'relative',
                          minWidth: '60px'
                        }}>
                          {msg.text}
                          
                          {/* 말풍선 꼬리 */}
                          <div style={{
                            position: 'absolute',
                            bottom: '6px',
                            [isAgentMessage ? 'right' : 'left']: '-8px',
                            width: 0,
                            height: 0,
                            borderStyle: 'solid',
                            borderWidth: isAgentMessage 
                              ? '8px 0 0 8px'
                              : '8px 8px 0 0',
                            borderColor: isAgentMessage 
                              ? 'transparent transparent transparent #28a745'
                              : isSystemMessage
                              ? 'transparent #ffc107 transparent transparent'
                              : isCustomerMessage
                              ? 'transparent #667eea transparent transparent'
                              : 'transparent #ffffff transparent transparent'
                          }} />
                        </div>
                        
                        {/* 시간 표시 - 생성날짜 표시 */}
                        <div style={{
                          fontSize: '11px',
                          color: '#999',
                          marginTop: '6px',
                          fontFamily: 'monospace'
                        }}>
                          {formatTime(msg.timestamp)}
                        </div>
                      </div>

                      {/* 오른쪽 아바타 (상담사 메시지용) */}
                      {isAgentMessage && (
                        <div style={{
                          width: '36px',
                          height: '36px',
                          borderRadius: '50%',
                          background: 'linear-gradient(135deg, #28a745 0%, #20c997 100%)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '16px',
                          color: 'white',
                          flexShrink: 0,
                          fontWeight: 'bold',
                          boxShadow: '0 2px 8px rgba(40, 167, 69, 0.25)'
                        }}>
                          {agentInfo.name.charAt(0).toUpperCase()}
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* 로딩 인디케이터 */}
                {isLoading && (
                  <div style={{
                    display: 'flex',
                    justifyContent: 'flex-end',
                    marginBottom: '16px',
                    alignItems: 'flex-end',
                    gap: '12px',
                    width: '100%'
                  }}>
                    <div style={{
                      maxWidth: '65%',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-end'
                    }}>
                      <div style={{
                        fontSize: '12px',
                        color: '#666',
                        marginBottom: '6px',
                        fontWeight: '500'
                      }}>
                        {agentInfo.name}
                      </div>
                      
                      <div style={{
                        padding: '16px 20px',
                        borderRadius: '25px 25px 6px 25px',
                        background: 'white',
                        border: '2px solid #e1e5e9',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <div style={{ display: 'flex', gap: '4px' }}>
                            {[0, 1, 2].map(i => (
                              <div
                                key={i}
                                style={{
                                  width: '8px',
                                  height: '8px',
                                  borderRadius: '50%',
                                  background: '#28a745',
                                  animation: `pulse 1.4s infinite ${i * 0.2}s`
                                }}
                              />
                            ))}
                          </div>
                          <span style={{ fontSize: '14px', color: '#666' }}>
                            전송 중...
                          </span>
                        </div>
                      </div>
                    </div>
                    
                    <div style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '50%',
                      background: 'linear-gradient(135deg, #28a745 0%, #20c997 100%)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '16px',
                      color: 'white',
                      flexShrink: 0,
                      fontWeight: 'bold',
                      boxShadow: '0 2px 8px rgba(40, 167, 69, 0.25)'
                    }}>
                      {agentInfo.name.charAt(0).toUpperCase()}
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
              </div>

              {/* 입력 영역 */}
              <div style={{
                background: 'white',
                padding: '20px',
                borderTop: '1px solid #e1e5e9',
                boxShadow: '0 -2px 10px rgba(0,0,0,0.05)'
              }}>
                <div style={{ display: 'flex', gap: '15px', alignItems: 'flex-end' }}>
                  <textarea
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    onKeyPress={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        sendMessage();
                      }
                    }}
                    placeholder="고객에게 메시지를 입력하세요... (Enter로 전송)"
                    disabled={isLoading}
                    rows="2"
                    style={{
                      flex: 1,
                      padding: '16px 20px',
                      border: '2px solid #e1e5e9',
                      borderRadius: '25px',
                      resize: 'none',
                      fontSize: '16px',
                      lineHeight: '1.4',
                      maxHeight: '120px',
                      fontFamily: 'inherit',
                      background: '#f8f9fa',
                      transition: 'all 0.2s'
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#28a745';
                      e.target.style.background = 'white';
                      e.target.style.boxShadow = '0 0 0 3px rgba(40, 167, 69, 0.1)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#e1e5e9';
                      e.target.style.background = '#f8f9fa';
                      e.target.style.boxShadow = 'none';
                    }}
                  />
                  <button
                    onClick={sendMessage}
                    disabled={!newMessage.trim() || isLoading}
                    style={{
                      width: '60px',
                      height: '60px',
                      borderRadius: '50%',
                      background: (!newMessage.trim() || isLoading) 
                        ? 'linear-gradient(135deg, #ccc 0%, #999 100%)' 
                        : 'linear-gradient(135deg, #28a745 0%, #20c997 100%)',
                      color: 'white',
                      border: 'none',
                      cursor: (!newMessage.trim() || isLoading) ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '24px',
                      transition: 'all 0.2s',
                      flexShrink: 0,
                      boxShadow: (!newMessage.trim() || isLoading) 
                        ? 'none'
                        : '0 6px 20px rgba(40, 167, 69, 0.3)'
                    }}
                    onMouseOver={(e) => {
                      if (!(!newMessage.trim() || isLoading)) {
                        e.target.style.transform = 'scale(1.05)';
                        e.target.style.boxShadow = '0 8px 25px rgba(40, 167, 69, 0.4)';
                      }
                    }}
                    onMouseOut={(e) => {
                      if (!(!newMessage.trim() || isLoading)) {
                        e.target.style.transform = 'scale(1)';
                        e.target.style.boxShadow = '0 6px 20px rgba(40, 167, 69, 0.3)';
                      }
                    }}
                  >
                    {isLoading ? '⏳' : '📤'}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 0.4; }
          50% { opacity: 1; }
        }
      `}</style>
    </div>
  );
}