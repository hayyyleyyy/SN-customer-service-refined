import '@servicenow/sdk/global'
import { ApplicationMenu, Record } from '@servicenow/sdk/core'
import { agentRole } from '../roles/customer-service-roles.now.ts'

// 메인 애플리케이션 메뉴 생성
export const customerServiceMenu = ApplicationMenu({
  $id: Now.ID['customer_service_menu'],
  title: 'Customer Service',
  hint: '고객 서비스 관리 도구',
  description: '고객 상담, 채팅 관리 및 요청 처리를 위한 애플리케이션',
  active: true,
  order: 100,
  roles: ['admin', agentRole] // ApplicationMenu의 roles는 문자열과 Role 객체의 배열
})

// 상담사 대시보드 모듈 (Agent Dashboard UI Page로 연결)
export const agentDashboardModule = Record({
  $id: Now.ID['agent_dashboard_module'],
  table: 'sys_app_module',
  data: {
    title: '상담사 대시보드',
    application: customerServiceMenu.$id,
    link_type: 'DIRECT',
    query: 'x_mecr_customer_se_agent_dashboard.do', // 실제 UI Page URL로 수정
    hint: '실시간 고객 상담 및 채팅 관리',
    description: '고객 요청 수락, 실시간 채팅, 상담 이력 관리',
    active: true,
    order: 100
  }
})

// 채팅 관리 섹션 구분자
export const chatManagementSeparator = Record({
  $id: Now.ID['chat_management_separator'],
  table: 'sys_app_module',
  data: {
    title: '채팅 관리',
    application: customerServiceMenu.$id,
    link_type: 'SEPARATOR',
    active: true,
    order: 200
  }
})

// 채팅 대화 리스트 모듈
export const chatConversationsModule = Record({
  $id: Now.ID['chat_conversations_module'],
  table: 'sys_app_module',
  data: {
    title: '채팅 대화',
    application: customerServiceMenu.$id,
    link_type: 'LIST',
    name: 'x_mecr_customer_se_chat_conversation',
    hint: '모든 채팅 대화 기록 조회',
    description: '고객과의 채팅 대화 기록 및 상태 관리',
    active: true,
    order: 210
  }
})

// 채팅 메시지 모듈
export const chatMessagesModule = Record({
  $id: Now.ID['chat_messages_module'],
  table: 'sys_app_module',
  data: {
    title: '채팅 메시지',
    application: customerServiceMenu.$id,
    link_type: 'LIST',
    name: 'x_mecr_customer_se_chat_message',
    hint: '채팅 메시지 기록 조회',
    description: '개별 채팅 메시지 상세 기록',
    active: true,
    order: 220
  }
})

// 요청 관리 섹션 구분자
export const requestManagementSeparator = Record({
  $id: Now.ID['request_management_separator'],
  table: 'sys_app_module',
  data: {
    title: '요청 관리',
    application: customerServiceMenu.$id,
    link_type: 'SEPARATOR',
    active: true,
    order: 300
  }
})

// 상담사 요청 모듈
export const agentRequestsModule = Record({
  $id: Now.ID['agent_requests_module'],
  table: 'sys_app_module',
  data: {
    title: '상담사 요청',
    application: customerServiceMenu.$id,
    link_type: 'LIST',
    name: 'x_mecr_customer_se_agent_request',
    hint: '고객의 상담사 요청 관리',
    description: '고객이 요청한 상담사 지원 요청 처리',
    active: true,
    order: 310
  }
})

// 대기 중인 요청만 보기
export const pendingRequestsModule = Record({
  $id: Now.ID['pending_requests_module'],
  table: 'sys_app_module',
  data: {
    title: '대기 중인 요청',
    application: customerServiceMenu.$id,
    link_type: 'LIST',
    name: 'x_mecr_customer_se_agent_request',
    filter: 'status=pending',
    hint: '처리 대기 중인 상담 요청만 조회',
    description: '아직 상담사가 배정되지 않은 요청들',
    active: true,
    order: 320
  }
})

// 진행 중인 상담
export const activeChatsModule = Record({
  $id: Now.ID['active_chats_module'],
  table: 'sys_app_module',
  data: {
    title: '진행 중인 상담',
    application: customerServiceMenu.$id,
    link_type: 'LIST',
    name: 'x_mecr_customer_se_agent_request',
    filter: 'status=in_progress',
    hint: '현재 진행 중인 상담 조회',
    description: '상담사가 배정되어 진행 중인 상담들',
    active: true,
    order: 330
  }
})

// 고객 위젯 섹션 구분자
export const customerWidgetSeparator = Record({
  $id: Now.ID['customer_widget_separator'],
  table: 'sys_app_module',
  data: {
    title: '고객 도구',
    application: customerServiceMenu.$id,
    link_type: 'SEPARATOR',
    active: true,
    order: 400
  }
})

// 고객 채팅 위젯 모듈
export const customerChatModule = Record({
  $id: Now.ID['customer_chat_module'],
  table: 'sys_app_module',
  data: {
    title: '고객 채팅',
    application: customerServiceMenu.$id,
    link_type: 'DIRECT',
    query: 'x_mecr_customer_se_chat.do', // 실제 UI Page URL로 수정
    hint: '고객용 실시간 채팅 서비스',
    description: 'AI 상담 및 상담사 요청 기능이 포함된 채팅',
    active: true,
    order: 410
  }
})