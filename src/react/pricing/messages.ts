// Built-in text, Korean and English: the `pricingTable` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";

export const pricingTableMessages: MessageSection<"pricingTable"> = {
  name: "pricingTable",
  ko: { billing: "결제 주기", monthly: "월간", yearly: "연간", perMonth: "/월", perYear: "/년", excluded: "제외", recommended: "추천" },
  en: { billing: "Billing period", monthly: "Monthly", yearly: "Yearly", perMonth: "/mo", perYear: "/yr", excluded: "Not included", recommended: "Recommended" },
};
