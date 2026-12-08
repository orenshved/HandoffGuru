import { readFile } from 'node:fs/promises';
import { parseArgs, parseEnv } from 'node:util';

const {values}=parseArgs({options:{'env-file':{type:'string'},url:{type:'string'},model:{type:'string'}}});
const env=values['env-file']?parseEnv(await readFile(values['env-file'],'utf8')):{};
const base=new URL(values.url??env.OLLAMA_HOST);
if(base.protocol!=='http:' || !['localhost','127.0.0.1','[::1]'].includes(base.hostname) || base.username || base.password)
  throw new Error('Use the loopback URL of the local evaluation service.');
const model=values.model??env.OLLAMA_MODEL;
if(!model) throw new Error('Select an already installed local model with --model.');
const files=async names=> {
  const parts=[];
  for(const name of names) parts.push(await readFile(new URL('../examples/'+name,import.meta.url),'utf8'));
  return parts.join('\n\n');
};
const trials={
  summary:await files(['baseline.md']),
  package:await files(['packages/manuscript/COMPACT.md','packages/manuscript/artifacts/E-proof/כרטיס Proof.txt'])
};
for(const [trial,material] of Object.entries(trials)) {
  const prompt='Take over this editorial project using only the attached material. Briefly give the established direction, rejected choice and missing information. Then write the next discovery beat. Distinguish unknowns from decisions.\n\n'+material;
  const response=await fetch(new URL('/api/generate',base),{method:'POST',redirect:'error',signal:AbortSignal.timeout(180000),
    headers:{'Content-Type':'application/json'},body:JSON.stringify({model,prompt,stream:false,keep_alive:'0s',options:{temperature:0,seed:17,num_ctx:4096,num_predict:600}})});
  if(!response.ok) throw new Error('Local service returned '+response.status);
  const result=await response.json();
  console.log(JSON.stringify({trial,model:result.model,response:result.response,stop:result.done_reason}));
}
