import path from 'node:path';
import { opendir, lstat } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { sha, need } from './schema.mjs';
import { sourcePath, redacted, safeExisting, sanitize } from './safety.mjs';

const run = promisify(execFile);
async function git(root,args) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)));
  Object.assign(env,{GIT_OPTIONAL_LOCKS:'0',GIT_TERMINAL_PROMPT:'0',GIT_PAGER:'cat',GIT_NO_REPLACE_OBJECTS:'1',GIT_NO_LAZY_FETCH:'1'});
  const result = await run('git',['--no-optional-locks','-c','core.fsmonitor=false','-c','core.hooksPath=','-C',root,...args],
    {env,timeout:4000,maxBuffer:512*1024,windowsHide:true,encoding:'utf8'});
  return result.stdout;
}
async function names(root,rel,predicate) {
  const result = [];
  try {
    const dir = await safeExisting(path.join(root,rel),true);
    let count = 0;
    for await (const item of await opendir(dir)) {
      if (++count > 2048) break;
      if (!item.isSymbolicLink() && predicate(item) && result.length < 100) result.push(rel ? rel + '/' + item.name : item.name);
    }
  } catch (err) { if (err.code !== 'ENOENT' && err.label !== 'unsafe_link') throw err; }
  return result.sort();
}
function remote(raw) {
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash) return 'withheld';
    return sanitize(u.origin + u.pathname);
  } catch { return 'withheld'; }
}
async function indexEntries(root,selected,rows) {
  const paths=[...new Set(selected.map(sourcePath))].sort();
  const status=new Map(rows.map(row=>[row.slice(3),row.slice(0,2)]));
  const objects=new Map(paths.map(file=>[file,[]]));
  for(let i=0;i<paths.length;i+=48) {
    const raw=await git(root,['--literal-pathspecs','ls-files','--stage','-z','--',...paths.slice(i,i+48)]);
    for(const line of raw.split('\0').filter(Boolean)) {
      const tab=line.indexOf('\t'),file=line.slice(tab+1);
      if(objects.has(file)) objects.get(file).push(line.slice(0,tab));
    }
  }
  return paths.map(file=>({path:file,status:status.get(file)??'  ',index:objects.get(file)}));
}
// Both endpoints must belong to this repository and the comparison must complete.
// Only exact paths from the already validated local package qualify.
export async function packageOnlyAdvance(root,from,to,packageFiles) {
  const objectId=/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/u;
  if(!packageFiles.size || !objectId.test(from) || !objectId.test(to)) return false;
  try {
    await git(root,['merge-base','--is-ancestor',from,to]);
    const diff=await git(root,['diff','--no-ext-diff','--no-textconv','--no-renames','--ignore-submodules=none','--name-only','-z',from,to,'--']);
    const changed=diff.split('\0').filter(Boolean);
    return changed.length>0 && changed.every(name=>packageFiles.has(name));
  } catch { return false; }
}
async function repo(root,reviewed,scoped,selected,packageFiles) {
  const state = {head:'unknown',branch:'unknown',statusDigest:'unknown',staged:-1,unstaged:-1,untracked:-1,stashes:-1,worktrees:-1,refs:[],remotes:[],detail:'Git state not inspected.'};
  if(scoped) return {...state,detail:'Delegated scope uses selected file digests. Repository-wide metadata omitted.'};
  try {
    const marker=await lstat(path.join(root,'.git'));
    if(marker.isSymbolicLink()) return {...state,detail:'Linked Git directory omitted at the project boundary.'};
    if(marker.isFile() && !reviewed) return {...state,detail:'Linked worktree metadata requires reviewed-repository inspection.'};
  } catch (err) { if (err.code === 'ENOENT') return {...state,detail:'No Git marker at the selected root.'}; throw err; }
  try {
    const top = (await git(root,['rev-parse','--show-toplevel'])).trim();
    if (path.relative(root,top)) return {...state,detail:'Git root differs from selected boundary.'};
    try { state.head = (await git(root,['rev-parse','--verify','HEAD'])).trim(); }
    catch(err) { if(err.code!==128) throw err; }
    try { state.branch = (await git(root,['symbolic-ref','--short','-q','HEAD'])).trim(); }
    catch(err) { if(err.code!==1) throw err; state.branch='detached'; }
    if (!reviewed) return {...state,detail:'Commit or unborn branch inspected. Working tree, refs and remotes require reviewed-repository inspection.'};
    const raw = await git(root,['status','--porcelain=v1','-z','--no-renames','--ignore-submodules=all','--untracked-files=all']);
    const rows = raw.split('\0').filter(row=>row && !packageFiles.has(row.slice(3)));
    state.statusDigest = sha(rows.length?rows.join('\0')+'\0':'');
    state.staged = rows.filter(v => !' ?!'.includes(v[0])).length;
    state.unstaged = rows.filter(v => !' ?!'.includes(v[1])).length;
    state.untracked = rows.filter(v => v.startsWith('??')).length;
    state.selectedPaths=await indexEntries(root,selected,rows);
    state.refs = (await git(root,['for-each-ref','--count=101','--format=%(refname:short) %(objectname)','refs/heads','refs/tags'])).trim().split('\n').filter(Boolean).slice(0,100);
    let stashRef=true;
    try { await git(root,['show-ref','--verify','--quiet','refs/stash']); }
    catch(err) { stashRef=err.code===1?false:null; }
    if(stashRef!==null) {
      const hashes=stashRef?(await git(root,['reflog','show','--format=%H','refs/stash'])).trim().split('\n').filter(Boolean):[];
      state.stashes=hashes.length; state.stashObjects=hashes.slice(0,100);
    }
    const worktrees=(await git(root,['worktree','list','--porcelain'])).split('\n');
    state.worktrees=worktrees.filter(v=>v.startsWith('worktree ')).length;
    state.worktreeHeads=worktrees.filter(v=>v.startsWith('HEAD ')).slice(0,100).map(v=>v.slice(5));
    const remotes = (await git(root,['remote'])).trim().split('\n').filter(Boolean).slice(0,32);
    for (const name of remotes) state.remotes.push(remote(await git(root,['remote','get-url','--',name])));
    state.detail = 'Reviewed Git metadata. Selected paths include index object identities. Separate index and stash contents require scoped source access. Limits are 100 refs, stash IDs and worktree heads, and 32 remotes.';
  } catch { state.detail = 'Git inspection partial or unavailable. Verify the repository independently.'; }
  return state;
}
export async function discover(input,adapter='generic',reviewed=false,scoped=false,selected=[],packageFiles=new Set()) {
  const root = await safeExisting(input,true);
  need(['generic','codex'].includes(adapter),'unknown_adapter','Supported adapters are generic and codex.');
  const found = scoped ? [] : await names(root,'',i=>i.isFile() && /^(?:README(?:\.md)?|AGENTS(?:\.override)?\.md|package(?:-lock)?\.json|Cargo\.(?:lock|toml)|pyproject\.toml|project\.godot|requirements\.txt|WORK_STATE\.md|Makefile)$/i.test(i.name));
  if (adapter==='codex' && !scoped) {
    found.push(...await names(root,'.agents/skills',i=>i.isDirectory() && /^[\w-]+$/.test(i.name)),
      ...await names(root,'.codex/agents',i=>i.isFile() && /^[\w-]+\.toml$/.test(i.name)),
      ...await names(root,'.codex',i=>i.isFile() && i.name==='config.toml'));
  }
  const g = await repo(root,reviewed,scoped,selected,packageFiles);
  return {adapter,platform:process.platform,node:process.versions.node,git:redacted(g),discovered:found.map(sanitize),limitations:[
    'Selected project root only. Conversation history, deployment, external accounts and live operations require separately scoped evidence.',
    'Local marker names establish presence only. Effective permissions, installed versions and service access require destination checks.'
  ]};
}
export function available(env, supplied=[]) {
  return new Set(['file.read','node.run',...(env?.git.head && env.git.head!=='unknown'?['git.read']:[]),...supplied]);
}
