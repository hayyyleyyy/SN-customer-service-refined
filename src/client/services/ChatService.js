export class ChatService {
  constructor() {
    this.conversationTable = 'x_mecr_customer_se_chat_conversation';
    this.messageTable = 'x_mecr_customer_se_chat_message';
    this.agentRequestTable = 'x_mecr_customer_se_agent_request';
  }

  async createConversation(data) {
    const response = await fetch(`/api/now/table/${this.conversationTable}?sysparm_display_value=all`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'X-UserToken': window.g_ck
      },
      body: JSON.stringify(data)
    });
    
    if (!response.ok) {
      throw new Error('Failed to create conversation');
    }
    
    const result = await response.json();
    return result.result;
  }

  async getConversation(conversationId) {
    const response = await fetch(`/api/now/table/${this.conversationTable}/${conversationId}?sysparm_display_value=all`, {
      headers: {
        'Accept': 'application/json',
        'X-UserToken': window.g_ck
      }
    });
    
    if (!response.ok) {
      throw new Error('Failed to get conversation');
    }
    
    const result = await response.json();
    return result.result;
  }

  async sendMessage(messageData) {
    const response = await fetch(`/api/now/table/${this.messageTable}?sysparm_display_value=all`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'X-UserToken': window.g_ck
      },
      body: JSON.stringify(messageData)
    });
    
    if (!response.ok) {
      throw new Error('Failed to send message');
    }
    
    const result = await response.json();
    return result.result;
  }

  async getMessages(conversationId) {
    const query = `conversation=${conversationId}^ORDERBYsent_at`;
    const response = await fetch(`/api/now/table/${this.messageTable}?sysparm_query=${query}&sysparm_display_value=all`, {
      headers: {
        'Accept': 'application/json',
        'X-UserToken': window.g_ck
      }
    });
    
    if (!response.ok) {
      throw new Error('Failed to get messages');
    }
    
    const result = await response.json();
    return result.result || [];
  }

  async updateConversationStatus(conversationId, status) {
    const response = await fetch(`/api/now/table/${this.conversationTable}/${conversationId}?sysparm_display_value=all`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'X-UserToken': window.g_ck
      },
      body: JSON.stringify({ status })
    });
    
    if (!response.ok) {
      throw new Error('Failed to update conversation status');
    }
    
    const result = await response.json();
    return result.result;
  }

  // 상담사 연결 요청 생성
  async requestAgent(requestData) {
    const response = await fetch(`/api/now/table/${this.agentRequestTable}?sysparm_display_value=all`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'X-UserToken': window.g_ck
      },
      body: JSON.stringify(requestData)
    });
    
    if (!response.ok) {
      throw new Error('Failed to request agent');
    }
    
    const result = await response.json();
    return result.result;
  }

  // 상담사 연결 상태 확인
  async getAgentRequestStatus(conversationId) {
    const query = `conversation=${conversationId}^status!=completed^status!=cancelled^ORDERBYDESCrequested_at`;
    const response = await fetch(`/api/now/table/${this.agentRequestTable}?sysparm_query=${query}&sysparm_limit=1&sysparm_display_value=all`, {
      headers: {
        'Accept': 'application/json',
        'X-UserToken': window.g_ck
      }
    });
    
    if (!response.ok) {
      throw new Error('Failed to get agent request status');
    }
    
    const result = await response.json();
    return result.result && result.result.length > 0 ? result.result[0] : null;
  }

  // AI 응답 평가 저장
  async rateAiResponse(messageId, rating, feedback) {
    // 메시지에 평가 정보 업데이트 (실제로는 별도 평가 테이블을 만들 수도 있음)
    const response = await fetch(`/api/now/table/${this.messageTable}/${messageId}?sysparm_display_value=all`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'X-UserToken': window.g_ck
      },
      body: JSON.stringify({ 
        // ServiceNow 필드에 평가 정보 저장 (커스텀 필드 추가 필요)
        // rating: rating,
        // feedback: feedback
      })
    });
    
    if (!response.ok) {
      throw new Error('Failed to rate AI response');
    }
    
    return await response.json();
  }
}