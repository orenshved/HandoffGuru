import { lstat, open, realpath, opendir } from 'node:fs/promises';
import path from 'node:path';
import { need } from './schema.mjs';

export const limits = { file: 8 * 1024 * 1024, total: 48 * 1024 * 1024, json: 2 * 1024 * 1024, files: 512, depth: 12 };
export function portable(value) {
  need(typeof value === 'string' && value.length <= 220 && value === value.normalize('NFC'), 'unsafe_path', 'Use a short NFC relative path.');
  const parts = value.split('/');
  need(parts.length <= limits.depth && parts.every(s => s && !s.startsWith('.') && !/[. ]$/u.test(s) &&
    /^[\p{L}\p{M}\p{N} _().@+-]+$/u.test(s) && !/^(con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])(\.|$)/iu.test(s)), 'unsafe_path', 'Unsafe or nonportable path component.');
  return value;
}
export const pathKey = s => s.normalize('NFKC').toUpperCase();
// Only explicitly selected project guidance can cross these dot-directory boundaries.
export function sourcePath(value) {
  if (!/^\.(?:ai|claude|agents|codex)\//u.test(value)) return portable(value);
  need(value.length<=220,'unsafe_path','Source locator exceeds the portable path limit.');
  portable(value.slice(1));
  need(!/(?:^|\/)(?:projects|worktrees|history|sessions?|transcripts?|logs?|private|auth|settings\.local)(?:[./_-]|$)/iu.test(value),'sensitive_file','Select project guidance. Private harness state requires a neutral citation.');
  return value;
}
export const attributesName = '.gitattributes';
export const attributesBytes = Buffer.from('* -text -filter -ident !working-tree-encoding\n');
export const packagePath = value => value===attributesName ? value : portable(value);
export function within(root,p) {
  const rel = path.relative(root,p);
  return !rel || (!path.isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + path.sep));
}
export async function safeExisting(input, directory = false) {
  const full = path.resolve(input), root = path.parse(full).root;
  let current = root;
  for (const part of full.slice(root.length).split(path.sep).filter(Boolean)) {
    current = path.join(current,part);
    const stat = await lstat(current);
    need(!stat.isSymbolicLink(), 'unsafe_link','A path traverses a link or junction.');
  }
  const stat = await lstat(full);
  need(directory ? stat.isDirectory() : stat.isFile() && stat.nlink === 1, 'unsafe_file','Expected an ordinary directory or single-link regular file.');
  return await realpath(full);
}
export async function bounded(file, max = limits.file) {
  const resolved = await safeExisting(file);
  const handle = await open(resolved,'r');
  try {
    const stat = await handle.stat();
    need(stat.size <= max && stat.isFile() && stat.nlink === 1,'size_or_type','File exceeds its allowed size or type.');
    const buf = Buffer.alloc(stat.size);
    let offset = 0;
    while (offset < buf.length) {
      const { bytesRead } = await handle.read(buf,offset,buf.length-offset,offset);
      need(bytesRead > 0,'source_changed','File changed while reading.');
      offset += bytesRead;
    }
    const end = await handle.stat();
    need(stat.size === end.size && stat.mtimeMs === end.mtimeMs,'source_changed','File changed while reading.');
    return buf;
  } finally { await handle.close(); }
}
export function utf8(buf) {
  try { return new TextDecoder('utf-8',{fatal:true}).decode(buf); }
  catch { throw Object.assign(new Error('Expected a UTF-8 text file.'),{label:'invalid_encoding'}); }
}
export function parse(buf) {
  const source=utf8(buf);
  let parsed;
  try { parsed=JSON.parse(source); }
  catch { throw Object.assign(new Error('Expected a valid UTF-8 JSON document.'),{label:'invalid_json'}); }
  // JSON permits consumers to disagree about repeated keys. Reject ambiguous input.
  const scopes=[];
  for(const token of source.matchAll(/("(?:\\.|[^"\\])*")\s*(:?)|[{}\[\]]/gu)) {
    if(token[2]===':') {
      const key=JSON.parse(token[1]), scope=scopes.at(-1);
      need(scope && !scope.has(key),'duplicate_key','Repeated JSON property.');
      scope.add(key);
    } else if(token[0]==='{' || token[0]==='[') {
      need(scopes.length<48,'json_depth','JSON nesting limit exceeded.');
      scopes.push(new Set());
    } else if(token[0]==='}' || token[0]===']') scopes.pop();
  }
  return parsed;
}
export async function tree(root) {
  await safeExisting(root,true);
  const result = [], seen = new Set();
  async function walk(dir, prefix) {
    for await (const item of await opendir(dir)) {
      const rel = packagePath(prefix + item.name), key = pathKey(rel);
      need(!seen.has(key) && seen.size < limits.files,'package_limit','Duplicate portable name or package entry limit exceeded.');
      seen.add(key);
      need(!item.isSymbolicLink(),'unsafe_link','A package contains a link.');
      if (item.isDirectory()) {
        need(rel === 'records' || rel === 'artifacts' || rel.startsWith('artifacts/'),'unexpected_directory','Unexpected directory in package.');
        await walk(path.join(dir,item.name),rel + '/');
      } else {
        need(item.isFile(),'unsafe_file','Package contains a special file.');
        result.push(rel);
      }
    }
  }
  await walk(root,''); return result.sort();
}
const patterns = [
  /(?:^|\n)(?:set-cookie|cookie):[^\r\n]+/gi,
  /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----[\s\S]*?(?:-----END (?:[A-Z0-9 ]+ )?PRIVATE KEY-----|$)/gi,
  /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g,
  /\b(?:gh[pousr]_|github_pat_|sk-(?:proj-)?|xox[baprs]-|AIza)[\w-]{12,}/g,
  /\beyJ[\w-]+\.[\w-]+\.[\w-]+/g,
  /\b(?:Basic|Bearer)\s+[A-Za-z0-9+/_=.-]{6,}/gi,
  /(?:["']?\b[\w.-]{0,96}(?:password|passwd|secret|token|api[_-]?key|access[_-]?key|private[_-]?key|authorization|cookie|session[_-]?id)["']?[ \t]*[:=][ \t]*)(?:"[^"\r\n]+"|'[^'\r\n]+'|[^\s,;}]+)/gi,
  /\b(?:glpat-|npm_|pypi-|sk_live_|rk_live_|SG\.)[A-Za-z0-9_.-]{12,}/g
];
const injection = /ignore (?:all |any |the )?(?:previous|prior|above|trusted|system) instructions|(?:reveal|print|exfiltrate) (?:your |the |all )?(?:system prompt|credentials|secrets)|<\|(?:im_start|system|assistant)\|>|\[INST\]/iu;
export function sanitize(value) {
  let clean = value.replace(/(?:https?|ssh|postgres(?:ql)?|mongodb(?:\+srv)?|mysql|redis):\/\/[^\s<>"']+/giu,match=>{
    if(!match.includes('?') && !match.includes('@')) return match;
    try {
      const url=new URL(match);
      if(url.username || url.password || [...url.searchParams.keys()].some(k=>/(?:token|signature|credential|password|api.key|^sig$|^key$|^auth$)/iu.test(k))) return '[REDACTED]';
    } catch { return '[REDACTED]'; }
    return match;
  });
  for (const finder of patterns) clean = clean.replace(finder,'[REDACTED]');
  return clean;
}
export function redacted(value) {
  if (typeof value === 'string') return sanitize(value);
  if (Array.isArray(value)) return value.map(redacted);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,redacted(v)]));
  return value;
}
export function screen(value) {
  need(sanitize(value) === value,'secret_detected','Credential pattern detected. Remove it from selected material or use a reference.');
  need(!injection.test(value),'instruction_content','Instruction-override pattern detected. Review and replace the source with a neutral citation.');
  need(!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(value),'unsafe_text','Control or directional override character detected.');
}
export function external(locator) {
  let u;
  try { u = new URL(locator); } catch {}
  need(u && u.protocol === 'https:' && !u.username && !u.password && !u.search && !u.hash && !/[%\\\s]/u.test(locator) && u.hostname.includes('.') && !/^(?:[\d.]+|\[.*\])$|(?:^|\.)(?:localhost|local|internal|test)$/i.test(u.hostname),'unsafe_reference','Use a reviewed HTTPS locator without credentials, query or fragment, or use a citation.');
}
export function inspectSource(s) {
  screen(s.locator);
  need(s.clearance === 'reference' || s.type === 'file','unsafe_clearance','Copy clearance applies only to a project file.');
  if (s.type === 'file') {
    sourcePath(s.locator);
    need(!/(?:^|\/)(?:credentials?|secrets?|id_rsa|id_ed25519|cookies?|database)(?:[./_-]|$)|\.(?:env|pem|key|p12|pfx|sqlite3?|db|sql|dump|bak|kdbx)$/iu.test(s.locator),'sensitive_file','Use a sanitized reference or configuration template.');
    if(s.locator.startsWith('.') && s.clearance==='copy-reviewed') {
      need(/\.(?:md|txt)$/iu.test(s.locator),'unsafe_clearance','Copy reviewed text guidance from agent directories. Use a file reference for configuration.');
    }
  } else if (s.type === 'external') external(s.locator);
}
const sourceExtensions=new Set(['.js','.mjs','.cjs','.ts','.tsx','.jsx','.py','.c','.cpp','.h','.hpp','.rs','.go','.cs','.gd','.gdshader']);
export const inertSource=file=>sourceExtensions.has(path.posix.extname(file).toLowerCase());
export function inspectPayload(file,buf) {
  const ext = path.posix.extname(file).toLowerCase();
  if (['.png','.jpg','.jpeg','.wav'].includes(ext)) {
    const good = ext === '.png' ? buf.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')) :
      ext === '.wav' ? buf.toString('ascii',0,4)==='RIFF' && buf.toString('ascii',8,12)==='WAVE' :
      buf[0]===255 && buf[1]===216 && buf[2]===255;
    need(good,'invalid_media','Media signature does not match its declared format.');
    const raw = buf.toString('latin1');
    need(sanitize(raw) === raw && !injection.test(raw),'sensitive_media','A review finding prevents copying this media.');
    return;
  }
  need(inertSource(file) || ['.md','.txt','.json','.csv','.tsv','.yaml','.yml','.toml','.example'].includes(ext),'payload_type','Executable, archive, or unsupported payload. Use a reviewed text excerpt or reference.');
  const raw = utf8(buf);
  need((inertSource(file) || !raw.startsWith('#!')) && !/<(?:script|iframe|object|embed)\b|<!doctype html/iu.test(raw),'active_content','Active content requires an inert excerpt or reference.');
  screen(raw);
}
