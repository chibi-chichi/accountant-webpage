export type Country = "US" | "KR";
export type Currency = "USD" | "KRW";
export type AccountKind = "bank" | "debit" | "credit" | "cash" | "other";
export type TransactionKind = "income" | "expense" | "transfer" | "debt";
export type DebtAction = "borrow" | "repay_borrow" | "lend" | "collect_lend";

export type Account = {
  id: string; user_id: string; country: Country; currency: Currency; name: string;
  institution: string; kind: AccountKind; opening_minor: number; created_at: string;
};
export type Entry = {
  id: string; user_id: string; transaction_date: string; kind: TransactionKind;
  category: string; name: string; memo: string; amount_minor: number; currency: Currency;
  account_id: string; to_account_id: string | null; to_currency: Currency | null; received_minor: number | null; debt_action: DebtAction | null;
  counterparty: string | null; created_at: string;
};
export const accountKindLabels: Record<AccountKind,string> = {
  bank: "은행 계좌", debit: "체크카드", credit: "신용카드", cash: "현금", other: "기타",
};
export const categoryByKind: Record<"income" | "expense", string[]> = {
  income: ["급여", "부업", "이자", "환급", "선물", "기타 수입"],
  expense: ["식비", "카페", "교통", "주거", "공과금", "쇼핑", "구독", "의료", "교육", "여가", "여행", "기타 지출"],
};
export const debtLabels: Record<DebtAction,string> = {
  borrow: "돈 빌리기 (빚 증가)", repay_borrow: "빌린 돈 갚기 (빚 감소)",
  lend: "돈 빌려주기 (받을 돈 증가)", collect_lend: "빌려준 돈 받기 (받을 돈 감소)",
};
export const currencyFor = (country:Country):Currency => country === "US" ? "USD" : "KRW";
export function money(n:number,c:Currency) {
  return new Intl.NumberFormat(c === "USD" ? "en-US":"ko-KR",{style:"currency",currency:c, maximumFractionDigits:c==="USD"?2:0}).format(n/(c==="USD"?100:1));
}
export function toMinor(value:string,c:Currency):number|null {
  const s = value.trim().replaceAll(",", "");
  if (!/^\d+(?:\.\d{1,2})?$/.test(s)) return null;
  if(c==="KRW" && s.includes(".")) return null;
  const [whole,fraction=""] = s.split(".");
  const n = Number(whole) * (c==="USD"?100:1) + (c==="USD"?Number(fraction.padEnd(2,"0")):0);
  return Number.isSafeInteger(n) && n >= 0 ? n : null;
}
export const fromMinor = (n:number,c:Currency) => (n/(c==="USD"?100:1)).toFixed(c==="USD"?2:0);
export function changeFor(entry:Entry,accountId:string) {
  if(entry.kind==="transfer") return entry.account_id===accountId?-entry.amount_minor:entry.to_account_id===accountId?(entry.received_minor??0):0;
  if(entry.account_id!==accountId) return 0;
  if(entry.kind==="income") return entry.amount_minor;
  if(entry.kind==="expense") return -entry.amount_minor;
  // In this ledger, debt creation represents a negative account balance adjustment.
  // Debt repayments and collections reverse the corresponding signed entry.
  if (entry.debt_action === "borrow" || entry.debt_action === "lend") return -entry.amount_minor;
  if (entry.debt_action === "repay_borrow" || entry.debt_action === "collect_lend") return entry.amount_minor;
  return 0;
}
export function accountBalance(account:Account,entries:Entry[]) {
  return account.opening_minor + entries.reduce((sum,e)=>sum+changeFor(e,account.id),0);
}
export function debtSummary(entries:Entry[], currency:Currency) {
  const data=new Map<string,{counterparty:string;owed:number;receivable:number}>();
  for(const e of entries) {
    if(e.kind!=="debt"||e.currency!==currency||!e.counterparty)continue;
    const name=e.counterparty.trim();const key=name.toLocaleLowerCase();
    const row=data.get(key)??{counterparty:name,owed:0,receivable:0};
    if(e.debt_action==="borrow")row.owed+=e.amount_minor;
    if(e.debt_action==="repay_borrow")row.owed-=e.amount_minor;
    if(e.debt_action==="lend")row.receivable+=e.amount_minor;
    if(e.debt_action==="collect_lend")row.receivable-=e.amount_minor;
    data.set(key,row);
  }
  return [...data.values()].filter(d=>d.owed!==0||d.receivable!==0);
}
