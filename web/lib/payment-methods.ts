import type { Account, PaymentMethod } from "@/types";

/** The ways this customer may pay, in the order they are offered. */
export function paymentMethods(account?: Account, collecting = true): { value: PaymentMethod; title: string; note: string }[] {
  return [
    { value: "Prepaid", title: "Pay now with M-Pesa", note: "You'll get a prompt on your phone" },
    { value: "COD", title: "Receiver pays for delivery", note: "By M-Pesa when the package arrives" },
    ...(account?.options.goods && collecting ? [{ value: "Deduct" as const, title: "Take it from the money you collect", note: "We send you the rest" }] : []),
    ...(account?.options.account ? [{ value: "Account" as const, title: "Monthly account", note: "One statement at the end of the month" }] : []),
  ];
}
export const METHOD_LABELS: Record<PaymentMethod, string> = { Prepaid: "Prepaid", COD: "Pay on delivery", Deduct: "Taken from money collected", Account: "Monthly account" };
