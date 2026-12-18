import { formats,records } from "./input";
import { currencyOf,mask,money,precision } from "./normalize";
import { extract,Options } from "./transaction";
import { analyze } from "./analysis";
export type {Options as ParserOptions,Transaction} from "./transaction";
export {isoDate,money} from "./normalize";
export const maxInput=16*1024*1024;
const bankNames=["State Bank of India","HDFC Bank","ICICI Bank","Axis Bank","Kotak Mahindra Bank","Punjab National Bank","Bank of Baroda","Canara Bank","IDFC FIRST Bank","Federal Bank"];
function validate(o:Options){
  const switches=["detectDuplicates","enableCategorization","enableReconciliation","enableRecurringDetection","enableAnomalyDetection","maskSensitiveData","strictMode"];
  const known=[...switches,"currency","dateFormat","inputFormat","order","bank","minimumConfidence","merchantMappings","categoryOverrides"];
  if(!o || typeof o!=="object" || Array.isArray(o) || Object.keys(o).some(k=>!known.includes(k))) throw Error("Unknown parser configuration");
  for(const [k,v] of Object.entries(o)){
    if(switches.includes(k) && typeof v!=="boolean")throw Error("Invalid boolean option");
    if(["merchantMappings","categoryOverrides"].includes(k) && (!v || typeof v!=="object" || Array.isArray(v) || Object.values(v).some(x=>typeof x!=="string")))throw Error("Invalid mapping");
  }
  if(o.currency!==undefined && !Object.hasOwn(precision,o.currency) || o.dateFormat!==undefined && !["AUTO","DMY","MDY","YMD"].includes(o.dateFormat) ||
    o.inputFormat!==undefined && !formats.includes(o.inputFormat) || o.order!==undefined && !["ASC","DESC"].includes(o.order) ||
    o.minimumConfidence!==undefined && (!Number.isFinite(o.minimumConfidence) || o.minimumConfidence<0 || o.minimumConfidence>100) ||
    o.bank!==undefined && !bankNames.includes(o.bank)) throw Error("Invalid parser option value");
}
export function parseStatement(input:string, options:Options={}) {
  validate(options);
  if(typeof input!=="string" || !input.trim())throw Error("Empty statement");
  if(input.length>maxInput || input.split(/\r?\n/).some(s=>s.length>65536) && !/^\s*[\[{]/.test(input))throw Error("Statement or line exceeds input limit");
  if(/\0/.test(input) || /^(?:%PDF-|PK\x03\x04|<OFX>)/i.test(input))throw Error("Unsupported binary or statement format");
  const data=records(input,options.inputFormat??"AUTO");
  const rejectedRecords:{lineStart:number;lineEnd:number;originalRecord:string;code:string;description:string;suggestion:string}[]=[];
  const warnings:string[]=[],transactions=[];
  const codes=new Set(data.balances.map(b=>currencyOf(b.raw)).filter(Boolean));
  const currency=options.currency ?? (codes.size===1?[...codes][0]:null) ?? null;
  const bounds=new Map<string,{opening?:string;closing?:string}>();
  let bank=options.bank??null;
  for(const b of data.balances){
    const cur=currencyOf(b.raw)??currency, value=money(b.raw,cur);
    const bound=bounds.get(cur??"")??{},kind=b.kind as "opening"|"closing";
    if(value===null || bound[kind]!==undefined){warnings.push("Invalid or repeated "+kind+" balance at line "+b.line);continue;}
    bound[kind]=value;bounds.set(cur??"",bound);
  }
  for(const row of data.rows){
    const heading=bankNames.find(b=>b.toLowerCase()===row.raw.trim().toLowerCase());
    if(heading){bank=heading;data.ignored.push({line:row.lineStart,reason:"Bank heading"});continue;}
    const t=extract(row,options,currency);
    if(row.error || !t.originalDate && !t.amount){
      rejectedRecords.push({lineStart:row.lineStart,lineEnd:row.lineEnd,originalRecord:row.raw,code:"INVALID_RECORD",description:row.error||"No recognizable transaction fields",suggestion:"Supply a labelled date and amount column"});continue;
    }
    t.id="txn-"+(transactions.length+1);
    transactions.push(t);
  }
  const analysis=analyze(transactions,bounds,!!(rejectedRecords.length || warnings.length),options);
  const dates=transactions.flatMap(t=>t.transactionDate?[t.transactionDate]:[]).sort();
  const result={version:"2.0.0",metadata:{bank,currency:analysis.summaries.length===1?analysis.summaries[0].currency:null,format:data.format,statementStart:dates[0]??null,statementEnd:dates.at(-1)??null},transactions,...analysis,rejectedRecords,ignoredLines:data.ignored,warnings};
  if(options.strictMode && (warnings.length || rejectedRecords.length || transactions.some(t=>t.validation.requiresReview)))throw Error("Statement requires review in strict mode");
  if(options.maskSensitiveData){
    for(const t of transactions){
      t.description=mask(t.description);t.originalDescription=mask(t.originalDescription);t.source.originalRecord=mask(t.source.originalRecord);
      if(t.account)t.account="********"+t.account.slice(-4);
      if(t.referenceId)t.referenceId="********"+t.referenceId.slice(-4);
      if(t.merchant)t.merchant=mask(t.merchant);
    }
    for(const r of rejectedRecords)r.originalRecord=mask(r.originalRecord);
    for(const r of analysis.recurringPayments)r.merchant=mask(r.merchant);
    for(const s of analysis.summaries){
      const masked:Record<string,string>=Object.create(null);
      for(const [key,value] of Object.entries(s.expensesByMerchant)){const k=mask(key);masked[k]=decimalSum(masked[k],value,s.currency);}
      s.expensesByMerchant=masked;
    }
  }
  return result;
}
import {decimal,units} from "./normalize";
function decimalSum(a:string|undefined,b:string,currency:string|null){return decimal(units(a??"0")+units(b),precision[currency??"INR"]??2);}
export type ParserResult=ReturnType<typeof parseStatement>;
