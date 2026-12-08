"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { accountBalance, accountKindLabels, categoryByKind, changeFor, currencyFor, debtLabels, debtSummary, fromMinor, money, toMinor,
 type Account, type AccountKind, type Country, type DebtAction, type Entry, type TransactionKind,
} from "@/lib/real/ledger";
import { deleteAccount, deleteEntry, loadReal, saveAccount, saveEntry, type EntryInput } from "@/lib/real/cloud";

const field="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
const btn="rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50";
const card="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";
const countryNames:Record<Country,string>={US:"미국 계좌",KR:"한국 계좌"};
const kindNames:Record<TransactionKind,string>={income:"수입",expense:"지출",transfer:"내 계좌 이체",debt:"빚 / 대여"};
const today=()=>{const d=new Date();const y=d.getFullYear();const m=String(d.getMonth()+1).padStart(2,"0");const day=String(d.getDate()).padStart(2,"0");return `${y}-${m}-${day}`;};

function Field({title,children}:{title:string;children:ReactNode}){return <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>{title}</span>{children}</label>}
function Modal({title,children,onClose}:{title:string;children:ReactNode;onClose:()=>void}){return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3" onMouseDown={onClose}><section role="dialog" aria-modal="true" aria-label={title} onMouseDown={e=>e.stopPropagation()} className="max-h-[93vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl"><div className="mb-5 flex items-center justify-between gap-3"><h2 className="text-xl font-bold">{title}</h2><button type="button" onClick={onClose} className={`${btn} bg-slate-100`}>닫기</button></div>{children}</section></div>}
function AccountForm({account,onClose,onSaved}:{account?:Account;onClose:()=>void;onSaved:()=>Promise<void>}){
 const [country,setCountry]=useState<Country>(account?.country??"US");
 const [name,setName]=useState(account?.name??"");const [institution,setInstitution]=useState(account?.institution??"");
 const [kind,setKind]=useState<AccountKind>(account?.kind??"bank");
 const [opening,setOpening]=useState(account?fromMinor(account.opening_minor,account.currency):"0");
 const [working,setWorking]=useState(false);const [error,setError]=useState("");
 async function submit(){const currency=currencyFor(country);const opening_minor=toMinor(opening,currency);
 if(!name.trim()||opening_minor===null){setError("계좌 이름과 올바른 초기 잔액을 입력해 주세요. 음수 잔액은 현재 입력창에서 지원하지 않습니다.");return;}
 setWorking(true);setError("");try{await saveAccount({country,currency,name:name.trim(),institution:institution.trim(),kind,opening_minor},account?.id);await onSaved();onClose();}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setWorking(false);}}
 return <Modal title={account?"계좌 수정":"새 계좌 추가"} onClose={onClose}><div className="space-y-4">
 <Field title="국가"><select className={field} value={country} disabled={!!account} onChange={e=>{setCountry(e.target.value as Country);setOpening("0");}}><option value="US">미국 (USD)</option><option value="KR">한국 (KRW)</option></select></Field>
 <Field title="계좌/카드 이름"><input className={field} value={name} onChange={e=>setName(e.target.value)} placeholder="예: Chase Checking / 신한 체크카드"/></Field>
 <Field title="은행 또는 카드사 (선택)"><input className={field} value={institution} onChange={e=>setInstitution(e.target.value)} placeholder="예: Chase, Bank of America, 신한은행"/></Field>
 <Field title="종류"><select className={field} value={kind} onChange={e=>setKind(e.target.value as AccountKind)}>{Object.entries(accountKindLabels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></Field>
 <Field title={`초기 잔액 (${currencyFor(country)})`}><input className={field} type="text" inputMode="decimal" value={opening} onChange={e=>setOpening(e.target.value)} placeholder={country==="US"?"0.00":"0"}/></Field>
 <p className="text-xs text-slate-500">계좌별 카드 잔액은 별도로 계산합니다. 현재 버전에서 신용카드는 일반 잔액 계좌처럼 취급하며 청구액·결제일 관리는 포함하지 않습니다.</p>
 {account&&<p className="text-xs text-amber-700">거래가 연결된 계좌는 국가 및 통화를 변경할 수 없습니다. 다른 통화가 필요하면 새 계좌를 추가해 주세요.</p>}
 {error&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
 <button type="button" disabled={working} onClick={submit} className={`${btn} w-full bg-blue-600 text-white`}>{working?"저장 중...":"계좌 저장"}</button></div></Modal>
}
function EntryForm({accounts,accountId,entry,onClose,onSaved}:{accounts:Account[];accountId:string;entry?:Entry;onClose:()=>void;onSaved:()=>Promise<void>}){
 const base=accounts.find(a=>a.id===(entry?.account_id??accountId))!;
 const [kind,setKind]=useState<TransactionKind>(entry?.kind??"expense");
 const [source,setSource]=useState(entry?.account_id??accountId);
 const [target,setTarget]=useState(entry?.to_account_id??"");
 const [received,setReceived]=useState(entry?.received_minor&&entry.to_currency?fromMinor(entry.received_minor,entry.to_currency):"");
 const [action,setAction]=useState<DebtAction>(entry?.debt_action??"borrow");
 const [counterparty,setCounterparty]=useState(entry?.counterparty??"");
 const [date,setDate]=useState(entry?.transaction_date??today());
 const [category,setCategory]=useState(entry?.category??"식비");
 const [name,setName]=useState(entry?.name??"");const [memo,setMemo]=useState(entry?.memo??"");
 const [amount,setAmount]=useState(entry?fromMinor(entry.amount_minor,entry.currency):"");
 const [busy,setBusy]=useState(false);const [error,setError]=useState("");
 const sourceAccount=accounts.find(a=>a.id===source)??base;
 const choices=accounts.filter(a=>a.id!==sourceAccount.id);
 const targetAccount=accounts.find(a=>a.id===target);
 const categories=kind==="income"||kind==="expense"?categoryByKind[kind]:[];
 function switchKind(v:TransactionKind){setKind(v);setCategory(v==="income"?"급여":v==="expense"?"식비":v==="transfer"?"내 계좌 이체":"빚");setError("");}
 async function submit(){
  const n=toMinor(amount,sourceAccount.currency);
  if(!n||!date){setError("거래 날짜와 0보다 큰 금액을 입력해 주세요.");return;}
  if(kind==="transfer"&&(!target||target===source)){setError("다른 계좌를 선택해 주세요.");return;}
  const receivedMinor=kind==="transfer"?(targetAccount?.currency===sourceAccount.currency?n:targetAccount?toMinor(received,targetAccount.currency):null):null;
  if(kind==="transfer"&&(!receivedMinor||!targetAccount)){setError("받는 계좌의 입금 금액을 입력해 주세요.");return;}
  if(kind==="debt"&&!counterparty.trim()){setError("돈을 빌리거나 빌려준 상대방 이름을 입력해 주세요.");return;}
  const payload:EntryInput={transaction_date:date,kind,category:kind==="transfer"?"내 계좌 이체":kind==="debt"?"빚":category,
   name:kind==="transfer"?"계좌 간 이체":kind==="debt"?debtLabels[action]:name.trim()||category,memo:memo.trim(),
   amount_minor:n,currency:sourceAccount.currency,account_id:source,to_account_id:kind==="transfer"?target:null,
   to_currency:kind==="transfer"?targetAccount!.currency:null,received_minor:receivedMinor,
   debt_action:kind==="debt"?action:null,counterparty:kind==="debt"?counterparty.trim():null};
  setBusy(true);setError("");try{await saveEntry(payload,entry?.id);await onSaved();onClose();}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}
 }
 return <Modal title={entry?"거래 수정":"새 거래 입력"} onClose={onClose}><div className="space-y-4">
 <div className="grid grid-cols-2 gap-2">{(["income","expense","transfer","debt"] as const).map(k=><button key={k} type="button" onClick={()=>switchKind(k)} className={`${btn} ${kind===k?"bg-blue-600 text-white":"bg-slate-100 text-slate-600"}`}>{kindNames[k]}</button>)}</div>
 <Field title="거래 계좌"><select className={field} value={source} onChange={e=>{setSource(e.target.value);setTarget("");setReceived("");setAmount("");}}>{accounts.filter(a=>a.currency===base.currency).map(a=><option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}</select></Field>
 {kind==="transfer"&&<><Field title="받는 계좌"><select className={field} value={target} onChange={e=>{setTarget(e.target.value);setReceived("");}}><option value="">계좌 선택</option>{choices.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>{targetAccount&&targetAccount.currency!==sourceAccount.currency&&<Field title={`받는 계좌의 실제 입금 금액 (${targetAccount.currency})`}><input className={field} type="text" inputMode="decimal" value={received} onChange={e=>setReceived(e.target.value)} placeholder={targetAccount.currency==="USD"?"0.00":"0"}/></Field>}<p className="text-xs text-slate-500">같은 통화 이체는 출금액과 입금액이 동일해요. 미국↔한국 이체는 실제 입금 금액을 직접 적어 환전 차이를 반영합니다.</p></>}
 {kind==="debt"&&<><Field title="빚 종류"><select className={field} value={action} onChange={e=>setAction(e.target.value as DebtAction)}>{Object.entries(debtLabels).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></Field><Field title="상대방"><input className={field} value={counterparty} onChange={e=>setCounterparty(e.target.value)} placeholder="예: 친구, 가족"/></Field></>}
 {(kind==="income"||kind==="expense")&&<><Field title="카테고리"><select className={field} value={category} onChange={e=>setCategory(e.target.value)}>{!categories.includes(category)&&<option value={category}>{category}</option>}{categories.map(x=><option key={x} value={x}>{x}</option>)}</select></Field><Field title="이름 / 내역"><input className={field} value={name} onChange={e=>setName(e.target.value)} placeholder="예: 장보기, 월급"/></Field></>}
 <div className="grid grid-cols-2 gap-3"><Field title="날짜"><input className={field} type="date" value={date} onChange={e=>setDate(e.target.value)}/></Field><Field title={`금액 (${sourceAccount.currency})`}><input className={field} type="text" inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)} placeholder={sourceAccount.currency==="USD"?"0.00":"0"}/></Field></div>
 <Field title="메모 (선택)"><textarea rows={2} className={field} value={memo} onChange={e=>setMemo(e.target.value)}/></Field>
 {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
 <button type="button" disabled={busy} onClick={submit} className={`${btn} w-full bg-blue-600 text-white`}>{busy?"저장 중...":entry?"수정 저장":"거래 저장"}</button>
 </div></Modal>
}
export default function RealApp(){
 const [accounts,setAccounts]=useState<Account[]>([]);const [entries,setEntries]=useState<Entry[]>([]);
 const [loading,setLoading]=useState(true);const [busy,setBusy]=useState(false);const [error,setError]=useState("");
 const [country,setCountry]=useState<Country>("US");const [selected,setSelected]=useState<string|null>(null);
 const [accountForm,setAccountForm]=useState<Account|"new"|null>(null);const [entryForm,setEntryForm]=useState<Entry|"new"|null>(null);
 const [filter,setFilter]=useState("all");const [q,setQ]=useState("");
 const reload=useCallback(async()=>{const data=await loadReal();setAccounts(data.accounts);setEntries(data.entries);},[]);
 useEffect(()=>{let active=true;loadReal().then(x=>{if(active){setAccounts(x.accounts);setEntries(x.entries);}}).catch(e=>{if(active)setError(e instanceof Error?e.message:String(e));}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[]);
 const active=accounts.find(a=>a.id===selected)??null;
 const visibleAccounts=accounts.filter(a=>a.country===country);
 const currency=currencyFor(country);
 const totals=useMemo(()=>({US:accounts.filter(a=>a.country==="US").reduce((s,a)=>s+accountBalance(a,entries),0),KR:accounts.filter(a=>a.country==="KR").reduce((s,a)=>s+accountBalance(a,entries),0)}),[accounts,entries]);
 const accountEntries=useMemo(()=>entries.filter(e=>active&&(e.account_id===active.id||e.to_account_id===active.id)).filter(e=>(filter==="all"||e.kind===filter)&&`${e.name} ${e.memo} ${e.category} ${e.counterparty??""}`.toLowerCase().includes(q.toLowerCase().trim())),[entries,active,filter,q]);
 const debts=debtSummary(entries,currency);
 async function refresh(){setError("");await reload();}
 async function removeEntry(e:Entry){if(!confirm(`'${e.name}' 거래를 삭제할까요?`))return;setBusy(true);try{await deleteEntry(e.id);await refresh();}catch(err){setError(err instanceof Error?err.message:String(err));}finally{setBusy(false);}}
 async function removeAccount(a:Account){if(!confirm(`${a.name} 계좌를 삭제할까요? 연결된 거래가 있다면 삭제할 수 없습니다.`))return;setBusy(true);try{await deleteAccount(a.id);setSelected(null);await refresh();}catch(err){setError(err instanceof Error?err.message:String(err));}finally{setBusy(false);}}
 function entryDescription(e:Entry){if(e.kind==="transfer")return `${accounts.find(a=>a.id===e.account_id)?.name??"계좌"} → ${accounts.find(a=>a.id===e.to_account_id)?.name??"계좌"}`;if(e.kind==="debt")return `${debtLabels[e.debt_action??"borrow"]} · ${e.counterparty}`;return e.name;}
 return <div className="min-h-screen bg-slate-50 text-slate-900"><header className="border-b border-slate-200 bg-white"><div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-6"><div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-100 text-lg font-black text-blue-700">₩</div><div><strong>Asset Manager</strong><p className="text-xs text-slate-500">현실 가계부</p></div></div><Link href="/" className={`${btn} bg-slate-100`}>홈으로</Link></div></header>
 <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
 <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-extrabold">현실 가계부</h1><p className="mt-1 text-sm text-slate-500">미국·한국 계좌와 카드별 자산 관리</p></div><div className="flex gap-2"><button onClick={()=>{setAccountForm("new");setSelected(null);}} className={`${btn} bg-blue-600 text-white`}>＋ 계좌 추가</button><button onClick={()=>void refresh().catch(e=>setError(String(e)))} className={`${btn} bg-white border border-slate-200`}>새로고침</button></div></div>
 {error&&<div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
 {loading?<section className={card}>Supabase에서 계좌 내역을 불러오는 중...</section>:<>
 <div className="grid gap-4 sm:grid-cols-2"><button onClick={()=>{setCountry("US");setSelected(null);}} className={`${card} text-left ${country==="US"&&!active?"border-blue-400 ring-1 ring-blue-200":""}`}><span className="text-sm text-slate-500">미국 계좌 합계 · USD</span><div className="mt-2 text-2xl font-extrabold tabular-nums">{money(totals.US,"USD")}</div><p className="mt-1 text-xs text-slate-500">{accounts.filter(a=>a.country==="US").length}개 계좌</p></button><button onClick={()=>{setCountry("KR");setSelected(null);}} className={`${card} text-left ${country==="KR"&&!active?"border-blue-400 ring-1 ring-blue-200":""}`}><span className="text-sm text-slate-500">한국 계좌 합계 · KRW</span><div className="mt-2 text-2xl font-extrabold tabular-nums">{money(totals.KR,"KRW")}</div><p className="mt-1 text-xs text-slate-500">{accounts.filter(a=>a.country==="KR").length}개 계좌</p></button></div>
 {!active?<>
 <section className={card}><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-bold">{countryNames[country]} 목록</h2><div className="flex rounded-xl bg-slate-100 p-1">{(["US","KR"] as const).map(k=><button key={k} onClick={()=>setCountry(k)} className={`rounded-lg px-4 py-2 text-sm font-semibold ${country===k?"bg-white shadow-sm":"text-slate-500"}`}>{k==="US"?"미국":"한국"}</button>)}</div></div>
 {visibleAccounts.length===0?<p className="rounded-xl bg-slate-50 p-8 text-center text-sm text-slate-500">아직 등록한 계좌가 없어요. 계좌 추가 버튼으로 시작해 보세요.</p>:<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{visibleAccounts.map(a=><button key={a.id} onClick={()=>{setSelected(a.id);setFilter("all");setQ("");}} className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-left transition hover:border-blue-400 hover:bg-blue-50"><div className="flex items-center justify-between gap-2"><strong className="truncate">{a.name}</strong><span className="shrink-0 text-xs text-slate-500">{accountKindLabels[a.kind]}</span></div><p className="mt-1 text-xs text-slate-500">{a.institution||"기관 미지정"}</p><p className="mt-4 text-xl font-extrabold tabular-nums">{money(accountBalance(a,entries),a.currency)}</p></button>)}</div>}</section>
 <section className={card}><h2 className="mb-3 text-lg font-bold">빚 / 대여 현황 ({currency})</h2>{!debts.length?<p className="text-sm text-slate-500">등록된 빚·대여 잔액이 없어요.</p>:<div className="space-y-2">{debts.map(d=><div key={d.counterparty} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3"><strong>{d.counterparty}</strong><div className="text-right text-sm"><p>갚을 돈: <strong className="text-red-600">{money(d.owed,currency)}</strong></p><p>받을 돈: <strong className="text-blue-600">{money(d.receivable,currency)}</strong></p></div></div>)}</div>}<p className="mt-3 text-xs text-slate-500">빚 잔액은 이름이 같은 상대방의 빌림·상환·대여·회수 거래를 합산합니다. 다른 통화와는 합산하지 않습니다.</p></section>
 </>:<>
 <div className="flex flex-wrap items-center justify-between gap-2"><button className="text-sm font-semibold text-blue-700" onClick={()=>setSelected(null)}>← {countryNames[active.country]} 목록</button><div className="flex gap-2"><button onClick={()=>setAccountForm(active)} className={`${btn} bg-white border border-slate-200`}>계좌 수정</button><button disabled={busy} onClick={()=>void removeAccount(active)} className={`${btn} bg-red-50 text-red-600`}>계좌 삭제</button></div></div>
 <section className={card}><p className="text-sm text-slate-500">{active.institution} · {accountKindLabels[active.kind]}</p><h2 className="mt-1 text-xl font-bold">{active.name}</h2><p className="mt-3 text-3xl font-extrabold tabular-nums">{money(accountBalance(active,entries),active.currency)}</p><div className="mt-4 flex flex-wrap gap-2"><button onClick={()=>setEntryForm("new")} className={`${btn} bg-blue-600 text-white`}>＋ 거래 입력</button><button onClick={()=>{setSelected(null);setCountry(active.country);}} className={`${btn} bg-slate-100`}>모든 계좌 보기</button></div></section>
 <section className={card}><div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold">거래 내역</h2><span className="text-xs text-slate-500">{accountEntries.length}건</span></div><div className="mb-4 grid gap-2 sm:grid-cols-[180px_1fr]"><select value={filter} className={field} onChange={e=>setFilter(e.target.value)}><option value="all">전체 거래</option>{Object.entries(kindNames).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select><input className={field} value={q} onChange={e=>setQ(e.target.value)} placeholder="이름·메모·카테고리 검색"/></div>
 {accountEntries.length===0?<p className="rounded-xl bg-slate-50 p-8 text-center text-sm text-slate-500">거래가 없어요.</p>:<div className="divide-y divide-slate-100">{accountEntries.map(e=>{const delta=changeFor(e,active.id);return <div key={e.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div className="min-w-0 flex-1"><strong className="block break-words text-sm">{entryDescription(e)}</strong><p className="mt-1 text-xs text-slate-500">{e.transaction_date} · {kindNames[e.kind]} · {e.category}{e.memo?` · ${e.memo}`:""}</p></div><div className="flex items-center gap-3"><span className={`whitespace-nowrap text-sm font-bold ${delta>=0?"text-blue-600":"text-red-600"}`}>{delta>0?"+":""}{money(delta,e.currency)}</span><button onClick={()=>setEntryForm(e)} className="text-xs text-blue-600">수정</button><button disabled={busy} onClick={()=>void removeEntry(e)} className="text-xs text-red-600">삭제</button></div></div>;})}</div>}</section>
 </>}
 <p className="text-center text-xs text-slate-500">미국 달러와 한국 원화의 총액은 합산하지 않습니다. 국가 간 이체는 출금액과 실제 입금액을 각각 기록합니다. 신용카드 청구액 기능은 추후 추가할 수 있어요.</p>
 </>}
 </main>
 {accountForm&&<AccountForm key={accountForm==="new"?"new":accountForm.id} account={accountForm==="new"?undefined:accountForm} onClose={()=>setAccountForm(null)} onSaved={refresh}/>}
 {entryForm&&active&&<EntryForm key={entryForm==="new"?"new":entryForm.id} accounts={accounts} accountId={active.id} entry={entryForm==="new"?undefined:entryForm} onClose={()=>setEntryForm(null)} onSaved={refresh}/>}
 </div>
}
