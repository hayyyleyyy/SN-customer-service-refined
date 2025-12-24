import '@servicenow/sdk/global';
import { UiPage } from '@servicenow/sdk/core';
import chatWidgetPage from '../../client/index.html';

export const customer_service_chat_widget = UiPage({
  $id: Now.ID['customer-service-chat-widget'],
  endpoint: 'x_mecr_customer_se_chat.do',
  html: chatWidgetPage,
  direct: true
});