/** The one place where screens get their services. Swap implementations here per phase. */
import { ACCOUNTS_ON } from '@/config/features';
import { serverAuth } from './auth';
import { placeholderAuth, placeholderCalculation, placeholderExplanation, placeholderPayment, placeholderRules } from './placeholder';

export const services = {
  calculation: placeholderCalculation,
  rules: placeholderRules,
  explanation: placeholderExplanation,
  auth: ACCOUNTS_ON ? serverAuth : placeholderAuth,
  payment: placeholderPayment,
};
