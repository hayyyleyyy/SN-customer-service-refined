import '@servicenow/sdk/global'
import { Role } from '@servicenow/sdk/core'

// 고객 역할 - 채팅 위젯 사용 권한
export const customerRole = Role({
  name: 'x_mecr_customer_se.customer',
  description: '고객용 역할 - 채팅 서비스 이용 권한',
  can_delegate: false,
  elevated_privilege: false,
  grantable: true
})

// 상담사 역할 - 상담사 대시보드 및 관리 기능 사용 권한
export const agentRole = Role({
  name: 'x_mecr_customer_se.agent',
  description: '상담사용 역할 - 고객 상담 및 채팅 관리 권한',
  can_delegate: false,
  elevated_privilege: false,
  grantable: true
})

// 관리자 역할 - 모든 기능 접근 권한
export const managerRole = Role({
  name: 'x_mecr_customer_se.manager',
  description: '관리자용 역할 - 모든 고객 서비스 관리 권한',
  can_delegate: true,
  elevated_privilege: false,
  grantable: true,
  contains_roles: [customerRole, agentRole] // 고객과 상담사 역할을 포함
})