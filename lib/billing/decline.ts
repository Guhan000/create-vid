/**
 * Plain-language copy for a card decline code from Dodo (`payment.error_code`).
 * Display only: it never decides billing state. Unknown or missing codes get a
 * generic line, so a new Dodo code never breaks the page.
 */
const DECLINE_COPY: Record<string, string> = {
  INSUFFICIENT_FUNDS: "Your card didn’t have enough funds.",
  CARD_VELOCITY_EXCEEDED: "Your card hit its limit for recent transactions.",
  TRANSACTION_NOT_ALLOWED: "Your bank blocked this charge. Banks often block international or subscription charges on debit cards.",
  CARD_DECLINED: "Your bank declined the charge. Banks often block international or subscription charges on debit cards.",
  GENERIC_DECLINE: "Your bank declined the charge. Banks often block international or subscription charges on debit cards.",
  DO_NOT_HONOR: "Your bank declined the charge. Banks often block international or subscription charges on debit cards.",
  INVALID_ACCOUNT: "This card can’t be charged anymore. It may be closed or replaced.",
  EXPIRED_CARD: "This card has expired.",
  LOST_CARD: "This card can’t be charged anymore. It may be closed or replaced.",
  STOLEN_CARD: "This card can’t be charged anymore. It may be closed or replaced.",
  INCORRECT_NUMBER: "The card details didn’t match.",
  INCORRECT_CVC: "The card’s security code didn’t match.",
  AUTHENTICATION_FAILED: "The card verification step wasn’t completed.",
};

export function declineMessage(code: string | null | undefined): string {
  return (code && DECLINE_COPY[code.toUpperCase()]) || "Your bank declined the payment.";
}
