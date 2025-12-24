import '@servicenow/sdk/global';
import { UiPage } from '@servicenow/sdk/core';
import agentDashboardPage from '../../client/agent-dashboard.html';

export const agent_dashboard = UiPage({
  $id: Now.ID['agent-dashboard'],
  endpoint: 'x_mecr_customer_se_agent_dashboard.do',
  html: agentDashboardPage,
  direct: true
});