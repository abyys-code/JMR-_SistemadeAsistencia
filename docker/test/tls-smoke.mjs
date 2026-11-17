import assert from 'node:assert/strict';
import https from 'node:https';
import http from 'node:http';
import {readFile,writeFile} from 'node:fs/promises';

// Local-only verification; never reads application credentials.
const ca=await readFile(new URL('../../.temp/docker-cert.pem',import.meta.url));
const stateFile=new URL('../../.temp/docker-tls-session.json',import.meta.url);
const domain='docker.sigae.test';
function request(urlPath,method='GET',cookie=''){
  return new Promise((resolve,reject)=>{
    const req=https.request({hostname:'127.0.0.1',port:8443,servername:domain,ca,path:urlPath,method,
      headers:{Host:domain,...(cookie?{Cookie:cookie}:{}),...(method==='POST'?{'Content-Type':'application/json'}:{})}},res=>{
      let body='';res.setEncoding('utf8');res.on('data',chunk=>body+=chunk);res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body}));
    });
    req.once('error',reject);req.end(method==='POST'?'{}':undefined);
  });
}
if(process.argv[2]==='after'){
  const previous=JSON.parse(await readFile(stateFile,'utf8'));
  const response=await request('/api/auth/csrf','GET',previous.cookie);
  assert.equal(response.status,200);
  assert.equal(JSON.parse(response.body).data.csrfToken,previous.token,'Session survives container recreation');
  console.log('PASS: HTTPS session and CSRF token survive production container recreation.');
}else{
  const redirect=await new Promise((resolve,reject)=>http.get({hostname:'127.0.0.1',port:8088,path:'/',headers:{Host:domain}},resolve).once('error',reject));
  assert.equal(redirect.statusCode,301);assert.equal(redirect.headers.location,`https://${domain}/`);redirect.resume();
  const response=await request('/api/auth/csrf');
  assert.equal(response.status,200);
  const setCookie=response.headers['set-cookie'][0];
  assert.match(setCookie,/; secure/i);assert.match(setCookie,/; HttpOnly/i);assert.match(setCookie,/; SameSite=Lax/i);
  const cookie=setCookie.split(';')[0],token=JSON.parse(response.body).data.csrfToken;
  assert.equal((await request('/api/auth/login','POST',cookie)).status,419);
  assert.equal((await request('/api/health')).status,200);
  await writeFile(stateFile,JSON.stringify({cookie,token}),{mode:0o600});
  console.log('PASS: production HTTPS, certificate verification, redirect, secure cookie and CSRF 419.');
}
