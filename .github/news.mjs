// Node 22+. Only the designated public news channel is read.
import {readFile,writeFile} from 'node:fs/promises';
const channel='1586301786820583425';
export function normalize(messages){
 const posts=[];
 for(const m of messages){
  if(m.channel_id!==channel || !/^\d{17,20}$/.test(m.id)||![0,19].includes(m.type))continue;
  const embeds=(m.embeds||[]).filter(e=>e.type==='rich');
  const text=[m.content,...embeds.flatMap(e=>[e.title,e.description,...(e.fields||[]).flatMap(f=>[f.name,f.value])])].filter(Boolean).join('\n').replace(/<@!?\d+>|<@&\d+>|<#\d+>|@everyone|@here/g,'').replace(/<a?:(\w+):\d+>/g,':$1:').replace(/^(?:#+|>+)\s*/gm,'').replace(/\*\*/g,'').trim().slice(0,8000);
  const image=[...(m.attachments||[]).map(a=>a.url),...embeds.map(e=>e.image?.url)].find(url=>typeof url==='string'&&url.startsWith('https://cdn.discordapp.com/attachments/'+channel+'/')&&/\.(?:png|webp|jpe?g|gif)(?:\?|$)/i.test(url))||'';
  if(text||image)posts.push({id:m.id,text,image});
 }
 return posts.slice(0,12)
}
async function request(url,token){
 const r=await fetch(url,{headers:{Authorization:'Bot '+token},signal:AbortSignal.timeout(15000),redirect:'error'});
 if(!r.ok)throw Error('Discord HTTP '+r.status);
 return r.json()
}
export async function sync(){
 const token=process.env.DISCORD_BOT_TOKEN;
 if(!token)throw Error('Missing DISCORD_BOT_TOKEN');
 const url='https://discord.com/api/v10/channels/'+channel;
 const meta=await request(url,token);
 if(meta.guild_id!=='1586286954671243308'||!meta.name.includes('новости'))throw Error('Unexpected channel');
 const messages=await request(url+'/messages?limit=30',token);
 const posts=normalize(messages);
 if(!posts.length&&messages.some(m=>[0,19].includes(m.type)))throw Error('Check Message Content Intent');
 const old=JSON.parse(await readFile('news.json','utf8'));
 for(const item of posts){
  const before=old.find(o=>o.id===item.id);
  if(before?.image&&before.image.split('?')[0]===item.image.split('?')[0]&&parseInt(new URL(before.image).searchParams.get('ex'),16)>Date.now()/1000+3600)item.image=before.image;
 }
 const data=JSON.stringify(posts);
 if(data!==JSON.stringify(old))await writeFile('news.json',data+'\n');
}
if(process.argv[1]?.endsWith('news.mjs'))await sync();
