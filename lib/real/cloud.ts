import { createClient } from "@/lib/supabase/client";
import type { Account, Entry } from "./ledger";

const db=()=>createClient();
function assert(error:{message:string}|null){if(error)throw new Error(error.message);}
export async function realUser(){
 const {data,error}=await db().auth.getUser();assert(error);
 if(!data.user)throw new Error("Google 로그인이 필요합니다. 메인 페이지에서 로그인해 주세요.");
 return data.user.id;
}
export async function loadReal(){
 const id=await realUser();
 const [accounts,entries]=await Promise.all([
   db().from("real_accounts").select("*").eq("user_id",id).order("created_at",{ascending:true}).limit(1000),
   db().from("real_transactions").select("*").eq("user_id",id).order("transaction_date",{ascending:false}).order("created_at",{ascending:false}).limit(10000),
 ]);
 assert(accounts.error);assert(entries.error);
 if((accounts.data?.length??0)===1000||(entries.data?.length??0)===10000)throw new Error("조회 한도를 초과했습니다. 페이지네이션 기능이 필요합니다.");
 return {accounts:(accounts.data??[]) as Account[], entries:(entries.data??[]) as Entry[]};
}
export async function saveAccount(payload:Pick<Account,"country"|"currency"|"name"|"institution"|"kind"|"opening_minor">,id?:string){
 const user_id=await realUser();const row={...payload,user_id,...(id?{id}:{})};
 const result=id?await db().from("real_accounts").update(row).eq("id",id).eq("user_id",user_id).select().single():await db().from("real_accounts").insert(row).select().single();
 assert(result.error);return result.data as Account;
}
export async function deleteAccount(id:string){const user_id=await realUser();const {error}=await db().from("real_accounts").delete().eq("id",id).eq("user_id",user_id);assert(error);}
export type EntryInput=Pick<Entry,"transaction_date"|"kind"|"category"|"name"|"memo"|"amount_minor"|"currency"|"account_id"|"to_account_id"|"to_currency"|"received_minor"|"debt_action"|"counterparty">;
export async function saveEntry(payload:EntryInput,id?:string){
 const user_id=await realUser();const row={...payload,user_id};
 const result=id?await db().from("real_transactions").update(row).eq("id",id).eq("user_id",user_id).select().single():await db().from("real_transactions").insert(row).select().single();
 assert(result.error);return result.data as Entry;
}
export async function deleteEntry(id:string){const user_id=await realUser();const {error}=await db().from("real_transactions").delete().eq("id",id).eq("user_id",user_id);assert(error);}
