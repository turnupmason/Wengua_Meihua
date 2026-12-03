const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const exp=Math.floor(Date.now()/1000)+3600;
const user={id:'00000000-0000-0000-0000-000000000001',aud:'authenticated',role:'authenticated',is_anonymous:false,email:'t@example.com',app_metadata:{},user_metadata:{},created_at:new Date().toISOString()};
const token=b64({alg:'ES256',kid:'k'})+'.'+b64({sub:user.id,role:'authenticated',exp,is_anonymous:false})+'.sig';
const session={access_token:token,token_type:'bearer',expires_in:3600,expires_at:exp,refresh_token:'r',user};
module.exports=async function mock(ctx){await ctx.route('https://fake.supabase.co/**',async route=>{const u=route.request().url();
 let body={};if(u.includes('/auth/v1/signup')||u.includes('/auth/v1/token')||u.includes('/auth/v1/verify'))body=session;else if(u.includes('/auth/v1/user'))body=user;else if(u.includes('/rest/v1/'))body=[];
 await route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:JSON.stringify(body)});});};
