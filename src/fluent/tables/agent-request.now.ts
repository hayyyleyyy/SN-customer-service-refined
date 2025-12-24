import '@servicenow/sdk/global'
import { Table, StringColumn, DateTimeColumn, ReferenceColumn, IntegerColumn } from '@servicenow/sdk/core'

export const x_mecr_customer_se_agent_request = Table({
  name: 'x_mecr_customer_se_agent_request',
  label: 'Agent Connection Request',
  schema: {
    conversation: ReferenceColumn({
      label: 'Conversation',
      referenceTable: 'x_mecr_customer_se_chat_conversation',
      mandatory: true
    }),
    customer_name: StringColumn({ 
      label: 'Customer Name', 
      maxLength: 100,
      mandatory: true
    }),
    customer_email: StringColumn({ 
      label: 'Customer Email', 
      maxLength: 100,
      mandatory: true
    }),
    subject: StringColumn({ 
      label: 'Subject', 
      maxLength: 200,
      mandatory: true
    }),
    ai_satisfaction_rating: IntegerColumn({
      label: 'AI Satisfaction Rating',
      min: 1,
      max: 5
    }),
    reason_for_agent: StringColumn({
      label: 'Reason for Agent Request',
      maxLength: 500
    }),
    status: StringColumn({
      label: 'Status',
      choices: {
        pending: { label: 'Pending', sequence: 0 },
        assigned: { label: 'Assigned', sequence: 1 },
        in_progress: { label: 'In Progress', sequence: 2 },
        completed: { label: 'Completed', sequence: 3 },
        cancelled: { label: 'Cancelled', sequence: 4 },
      },
      default: 'pending',
      dropdown: 'dropdown_without_none'
    }),
    assigned_agent: ReferenceColumn({
      label: 'Assigned Agent',
      referenceTable: 'sys_user'
    }),
    requested_at: DateTimeColumn({ 
      label: 'Requested At'
    }),
    connected_at: DateTimeColumn({ 
      label: 'Connected At'
    }),
    priority: IntegerColumn({
      label: 'Priority',
      default: 3,
      min: 1,
      max: 5
    })
  },
  allow_web_service_access: true,
  actions: ['create', 'read', 'update', 'delete'],
  display: 'customer_name',
  accessible_from: 'public'
})