import '@servicenow/sdk/global'
import { Table, StringColumn, DateTimeColumn, ReferenceColumn, BooleanColumn } from '@servicenow/sdk/core'

export const x_mecr_customer_se_chat_conversation = Table({
  name: 'x_mecr_customer_se_chat_conversation',
  label: 'Chat Conversation',
  schema: {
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
    status: StringColumn({
      label: 'Status',
      choices: {
        open: { label: 'Open', sequence: 0 },
        in_progress: { label: 'In Progress', sequence: 1 },
        closed: { label: 'Closed', sequence: 2 },
      },
      default: 'open',
      dropdown: 'dropdown_without_none'
    }),
    assigned_to: ReferenceColumn({
      label: 'Assigned To',
      referenceTable: 'sys_user'
    }),
    started_at: DateTimeColumn({ 
      label: 'Started At'
    }),
    ended_at: DateTimeColumn({ 
      label: 'Ended At'
    }),
    is_active: BooleanColumn({
      label: 'Is Active',
      default: true
    })
  },
  allow_web_service_access: true,
  actions: ['create', 'read', 'update', 'delete'],
  display: 'subject',
  accessible_from: 'public'
})