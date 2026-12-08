import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

export function need(condition, label, detail) {
  if (!condition) throw Object.assign(new Error(detail), { label });
}
export const json = value => JSON.stringify(value, null, 2) + '\n';
export const sha = value => createHash('sha256').update(value).digest('hex');
function ordered(value) {
  if (Array.isArray(value)) return value.map(ordered);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map(k => [k, ordered(value[k])]));
  }
  return value;
}
export const canonical = value => JSON.stringify(ordered(value));
export const fingerprint = value => sha(canonical(value));
const schemas = new Map();
function schema(name) {
  if (!schemas.has(name)) {
    const url = new URL('../references/schemas/v1/' + name + '.schema.json', import.meta.url);
    schemas.set(name, JSON.parse(readFileSync(url, 'utf8')));
  }
  return schemas.get(name);
}
// The interpreter accepts only our bundled schema documents.
function check(rule, value, path) {
  const fail = message => { throw Object.assign(new Error(path + ' ' + message), { label: 'invalid_schema' }); };
  if (rule.$ref) return check(schema(rule.$ref.replace('.schema.json', '')), value, path);
  if (rule.anyOf && !rule.anyOf.some(candidate => matches(candidate, value, path))) fail('has an invalid type or value');
  if ('const' in rule && value !== rule.const) fail('has an unsupported value');
  if (rule.enum && !rule.enum.includes(value)) fail('has an unsupported value');
  if (rule.type) {
    const type = value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;
    if (rule.type === 'integer' ? !Number.isSafeInteger(value) : type !== rule.type) fail('must be ' + rule.type);
  }
  if (typeof value === 'string') {
    const len = [...value].length;
    if (len < rule.minLength || len > rule.maxLength || (rule.pattern && !(new RegExp(rule.pattern,'u')).test(value))) fail('violates text constraints');
  }
  if (typeof value === 'number' && (value < rule.minimum || value > rule.maximum)) fail('is out of range');
  if (Array.isArray(value)) {
    if (value.length > rule.maxItems) fail('has too many items');
    if (rule.items) value.forEach((v,i) => check(rule.items,v,path + '[' + i + ']'));
  }
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    for (const k of rule.required ?? []) if (!Object.hasOwn(value,k)) fail('requires ' + k);
    for (const k of Object.keys(value)) {
      if (Object.hasOwn(rule.properties ?? {},k)) check(rule.properties[k], value[k], path + '.' + k);
      else if (rule.additionalProperties === false) fail('has an unknown property');
    }
  }
  for (const extra of rule.allOf ?? []) check(extra, value, path);
  if (rule.if && matches(rule.if,value,path)) check(rule.then,value,path);
}
function matches(rule,value,path) {
  try { check(rule,value,path); return true; }
  catch (err) { if (err.label === 'invalid_schema') return false; throw err; }
}
export function validate(name,value) { check(schema(name),value,name); return value; }
