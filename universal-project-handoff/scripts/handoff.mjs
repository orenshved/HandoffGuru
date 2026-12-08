import { parseEnv } from 'node:util';
import { build, readPackage } from './package.mjs';
import { compare, receive } from './receive.mjs';
import { bounded, sanitize, utf8 } from './safety.mjs';
import { discover } from './adapters.mjs';
import { compact } from './render.mjs';
import { need, json } from './schema.mjs';

const usage = `Universal Project Handoff (writes format 1.2)
  discover --project DIR [--adapter generic|codex] [--git-reviewed]
  export|checkpoint|update|delegate --project DIR --brief FILE --out NEW_DIR
    [--parent DIR] [--base DIR ...] [--task ID] [--profile NAME]
    [--target small,model,harness,machine,os,migration,archive,recovery]
    [--level context-only|incremental|self-contained] [--budget N] [--dry-run]
    [--adapter generic|codex] [--git-reviewed] [--env-file TRUSTED_DOTENV]
  import|audit --package DIR [--project DIR] [--base DIR ...]
    [--cap OPERATION ...] [--dep RECORD_ID ...] [--source SOURCE_ID ...] [--git-reviewed]
  compare --left DIR --right DIR
  compact --package DIR [--budget N]

Reports go to stdout. Exit 0 success or limitations, 2 invalid input, 3 blocked
on audit/import. A blocked checkpoint can still be preserved.`;
const flags={'--dry-run':'dryRun','--git-reviewed':'gitReviewed'};
const common=['project','adapter','gitReviewed'], creation=[...common,'brief','out','level','profile','target','budget','dryRun','env-file'];
const reading=[...common,'package','base','cap','dep','source'];
const modes={discover:common,export:creation,checkpoint:[...creation,'parent','base'],update:[...creation,'parent','base'],delegate:[...creation,'task'],audit:reading,import:reading,compare:['left','right'],compact:['package','budget','env-file']};
function options(mode,args) {
  need(Object.hasOwn(modes,mode),'unknown_mode','Use --help to list modes.');
  const result={};
  for(let i=0;i<args.length;i++) {
    const flag=args[i], key=flags[flag]??flag.slice(2);
    need(flag.startsWith('--') && modes[mode].includes(key),'unknown_option','Unsupported option for this mode.');
    const value=flags[flag]?true:args[++i];
    need(value!==undefined && (value===true || value && !value.startsWith('--')),'missing_option','Option requires a value.');
    if(['cap','dep','base','source'].includes(key)) (result[key]??=[]).push(value);
    else { need(!(key in result),'duplicate_option','Repeated option.'); result[key]=value; }
  }
  return result;
}
const [requested,...args]=process.argv.slice(2), mode=requested?.toLowerCase();
try {
  if(!mode||mode==='--help'||mode==='help') console.log(usage);
  else {
    const opt=options(mode,args);
    if(opt['env-file']) {
      const env=parseEnv(utf8(await bounded(opt['env-file'],65536)));
      opt.budget??=env.HANDOFF_CONTEXT_BUDGET;
    }
    if(opt.budget!==undefined) need(/^\d+$/.test(opt.budget) && +opt.budget>=160 && +opt.budget<=32000,'invalid_budget','Budget range is 160–32000 estimated tokens.');
    let report;
    if(['export','checkpoint','update','delegate'].includes(mode)) report=await build(mode,opt);
    else if(mode==='discover') {
      need(opt.project,'missing_option','Provide --project.');
      report=await discover(opt.project,opt.adapter,opt.gitReviewed);
    } else if(mode==='compare') {
      need(opt.left && opt.right,'missing_option','Provide --left and --right.');
      report=await compare(opt.left,opt.right);
    } else {
      need(opt.package,'missing_option','Provide --package.');
      if(mode==='compact') {
        const {m,records}=await readPackage(opt.package);
        report=compact(m,records,Number(opt.budget??m.contextBudget??900));
      } else report=await receive(opt);
    }
    process.stdout.write(typeof report==='string'?report:json(report));
    if(['audit','import'].includes(mode) && report.readiness==='BLOCKED') process.exitCode=3;
  }
} catch(err) {
  const detail=err.label?sanitize(err.message):err.code?'Filesystem or command failed (' + err.code + '). Check the selected paths and access.':'Unable to complete the operation.';
  process.stderr.write(json({error:err.label??'operation_failed',detail,...(['audit','import'].includes(mode)?{readiness:'INVALID'}:{})}));
  process.exitCode=2;
}
