import { cashFlowService } from './cashFlowService';
import { Context } from './context';
import { dailyEstimateService } from './dailyEstimateService';
import { dropdownOptionService } from './dropdownOptionService';
import { loanService } from './loanService';
import { receivedMoneyService } from './receivedMoneyService';

export function createServices(ctx: Context) {
  const received = receivedMoneyService(ctx);
  const cash = cashFlowService(ctx);
  return {
    received,
    cash,
    loans: loanService(ctx),
    daily: dailyEstimateService(ctx),
    options: dropdownOptionService(ctx),
    /** Home screen: the two features are reported side by side and never added together. */
    async dashboard() {
      return {
        totalReceivedMinor: await received.total(),
        recentReceived: await received.list({}, { limit: 5, offset: 0 }),
        ...(await cash.summary()),
      };
    },
  };
}
export type Services = ReturnType<typeof createServices>;
