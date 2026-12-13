const client = /*__CLIENT__*/;
function giftPage(request,state=null,status=200){
  const headers={...privacy,'Content-Type':'text/html; charset=utf-8','X-Robots-Tag':'noindex, noarchive',
    'Permissions-Policy':'camera=(), microphone=(), geolocation=()'};
  if(request.method==='HEAD')return new Response(null,{status,headers});
  const data=state?JSON.stringify(state).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026'):'null';
  return new Response(state?client.replace('<script type="application/json" id="enclosed">null',()=>'<script type="application/json" id="enclosed">'+data):client,{status,headers});
}
export default {async fetch(request,env){
  const {pathname}=new URL(request.url);
  if(pathname==='/api/letters')return publishLetter(request,env);
  if(pathname==='/make')return publishLetter(request,env,true);
  if(pathname.startsWith('/api/'))return giftAPI(request,env);
  if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405});
  const current=/^\/(s|sent)\/([A-Za-z0-9_-]{32})\/?$/.exec(pathname);
  if(current){
    try{
      const gift=await getLetter(env,current[2]);
      return giftPage(request,current[1]==='sent'?{receipt:current[2],gift}:gift);
    }catch(e){return giftPage(request,{error:e.code===404?'missing':'storage'},e.code||503);}
  }
  if(['/', '/example','/example/','/snow','/snow/'].includes(pathname)||/^\/g\/[A-Za-z0-9_-]{32}\/?$/.test(pathname))return giftPage(request);
  return new Response('Not found',{status:404});
}};
