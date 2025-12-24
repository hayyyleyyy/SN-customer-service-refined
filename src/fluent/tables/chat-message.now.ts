import '@servicenow/sdk/global'
import { Table, StringColumn, DateTimeColumn, ReferenceColumn, BooleanColumn } from '@servicenow/sdk/core'

export const x_mecr_customer_se_chat_message = Table({
  name: 'x_mecr_customer_se_chat_message',
  label: 'Chat Message',
  schema: {
    conversation: ReferenceColumn({
      label: 'Conversation',
      referenceTable: 'x_mecr_customer_se_chat_conversation',
      mandatory: true
    }),
    message: StringColumn({ 
      label: 'Message', 
      maxLength: 4000,
      mandatory: true
    }),
    sender_name: StringColumn({ 
      label: 'Sender Name', 
      maxLength: 100,
      mandatory: true
    }),
    sender_type: StringColumn({
      label: 'Sender Type',
      choices: {
        customer: { label: 'Customer', sequence: 0 },
        agent: { label: 'Agent', sequence: 1 },
        system: { label: 'System', sequence: 2 },
      },
      mandatory: true,
      dropdown: 'dropdown_without_none'
    }),
    sent_at: DateTimeColumn({ 
      label: 'Sent At'
    }),
    is_read: BooleanColumn({
      label: 'Is Read',
      default: false
    })
  },
  allow_web_service_access: true,
  actions: ['create', 'read', 'update', 'delete'],
  display: 'message',
  accessible_from: 'public'
})