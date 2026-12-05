export async function memberApi(path='/api/member',body,method='POST'){
  const options={credentials:'same-origin',cache:'no-store',method:body===undefined?'GET':method};
  if(body!==undefined){options.headers={'Content-Type':'application/json'};options.body=JSON.stringify(body);}
  if(typeof AbortSignal!=='undefined'&&AbortSignal.timeout)options.signal=AbortSignal.timeout(15000);
  let response;
  try{response=await fetch(path,options);}catch{throw Object.assign(new Error('暫時連唔到會員服務，請檢查網絡再試。'),{status:0});}
  let data;
  try{data=await response.json();}catch{throw Object.assign(new Error('會員服務暫時未能使用，請稍後再試。'),{status:response.status});}
  if(!response.ok)throw Object.assign(new Error(data.error?.message||'未能儲存會員進度。'),{status:response.status});
  return data;
}
