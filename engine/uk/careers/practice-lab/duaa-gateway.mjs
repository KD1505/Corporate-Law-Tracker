// Draft editorial triage only; not permission to disclose or legal advice.
// https://www.legislation.gov.uk/uksi/2026/1272/regulation/2/made
// https://www.legislation.gov.uk/ukpga/2025/18/section/45
// Snapshot: 21 December 2026. Recheck commencement before later use.
export function section45Status(f={}){
 const date=f.date;
 if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||date>'2026-12-21') return 'unresolved';
 if(date<'2026-12-04') return 'not-commenced';
 if(['HMRC','WRA','Revenue Scotland'].includes(f.authority)) return 'excluded';
 if(f.authority!=='other') return 'unresolved';
 const checks=['registered','individualRequest','registeredScope','publicFunction','dataProtectionPermits','investigatoryPowersPermits'].map(k=>f[k]);
 if(checks.includes(false)) return 'condition-failed';
 if(!checks.every(v=>v===true)) return 'unresolved';
 return 'conditions-met-review-required';
}
