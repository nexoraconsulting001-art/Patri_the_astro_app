/** The one place where screens get their services. Swap implementations here per phase. */
import { placeholderAuth, placeholderCalculation, placeholderExplanation, placeholderPayment, placeholderRules } from './placeholder';

export const services = {
  calculation: placeholderCalculation,
  rules: placeholderRules,
  explanation: placeholderExplanation,
  auth: placeholderAuth,
  payment: placeholderPayment,
};
