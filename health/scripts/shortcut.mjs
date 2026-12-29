// Builds the iPhone Shortcut that sends Apple Health data here, and signs it so an iPhone will open it. Needs a Mac.
// There is no key inside: the phone asks for it when the Shortcut is added. Run it again after changing KINDS.
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KINDS, SLEEP_DAYS } from '../shared/phone.mjs';

const ADDRESS = 'https://www.trevorcolson.com/api/health/ingest'; const HOLE = '\ufffc';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const xml = (v) => (v === true ? '<true/>' : v === false ? '<false/>' : typeof v === 'number' ? `<integer>${v}</integer>` : typeof v === 'string' ? `<string>${esc(v)}</string>` : Array.isArray(v) ? `<array>${v.map(xml).join('')}</array>` : `<dict>${Object.entries(v).map(([k, x]) => `<key>${esc(k)}</key>${xml(x)}`).join('')}</dict>`);
const act = (id, params) => ({ WFWorkflowActionIdentifier: `is.workflow.actions.${id}`, WFWorkflowActionParameters: params });
const out = (uuid, name, more) => ({ Type: 'ActionOutput', OutputUUID: uuid, OutputName: name, ...(more ? { Aggrandizements: more } : {}) });
const attach = (v) => ({ Value: v, WFSerializationType: 'WFTextTokenAttachment' });
/** Text with variables in it: a mix of strings and variables. */
const text = (...parts) => { let string = ''; const at = {}; for (const p of parts) { if (typeof p === 'string') string += p; else { at[`{${string.length}, 1}`] = p; string += HOLE; } } return { Value: { string, attachmentsByRange: at }, WFSerializationType: 'WFTextTokenString' }; };
const detail = (name) => [{ Type: 'WFPropertyVariableAggrandizement', PropertyName: name }];
const when = (name) => [...detail(name), { Type: 'WFDateFormatVariableAggrandizement', WFDateFormatStyle: 'ISO 8601', WFISO8601IncludeTime: true }];

const key = randomUUID(); const body = randomUUID(); const reply = randomUUID(); const said = randomUUID();
const find = (uuid, label, days) => act('filter.health.quantity', { UUID: uuid, WFContentItemFilter: { Value: { WFActionParameterFilterPrefix: 1, WFContentPredicateBoundedDate: false, WFActionParameterFilterTemplates: [
  { Bounded: true, Operator: 4, Property: 'Type', Removable: false, Values: { Enumeration: { Value: label, WFSerializationType: 'WFStringSubstitutableState' } } },
  { Bounded: true, Operator: 1001, Property: 'Start Date', Removable: false, Values: { Number: String(days), Unit: 16 } },
] }, WFSerializationType: 'WFContentPredicateTableTemplate' } });
const kinds = [...KINDS.map(([k, label, days]) => ({ k, label, days, uuid: randomUUID(), parts: [['dates', when('Start Date')], ['values', detail('Value')], ['unit', detail('Unit')], ['source', detail('Source')]] })), { k: 'sleep', label: 'Sleep', days: SLEEP_DAYS, uuid: randomUUID(), parts: [['starts', when('Start Date')], ['ends', when('End Date')], ['stages', detail('Value')]] }];

const workflow = {
  WFWorkflowName: 'Trev’s Health', WFWorkflowClientVersion: '2607.0.5', WFWorkflowMinimumClientVersion: 900, WFWorkflowMinimumClientVersionString: '900', WFWorkflowIcon: { WFWorkflowIconStartColor: 4282601983, WFWorkflowIconGlyphNumber: 59511 },
  WFWorkflowTypes: [], WFWorkflowInputContentItemClasses: [], WFWorkflowOutputContentItemClasses: [], WFWorkflowHasShortcutInputVariables: false, WFWorkflowHasOutputFallback: false,
  WFWorkflowImportQuestions: [{ ActionIndex: 0, Category: 'Parameter', ParameterKey: 'WFTextActionText', Text: 'Paste your phone key from Trev’s Health, Settings.', DefaultValue: '' }],
  WFWorkflowActions: [
    act('gettext', { UUID: key, WFTextActionText: '' }), ...kinds.map((x) => find(x.uuid, x.label, x.days)),
    act('gettext', { UUID: body, WFTextActionText: text(...kinds.flatMap((x) => x.parts.flatMap(([part, how]) => [`[${x.k} ${part}]\n`, out(x.uuid, 'Health Samples', how), '\n']))) }),
    act('downloadurl', { UUID: reply, WFURL: ADDRESS, WFHTTPMethod: 'POST', ShowHeaders: true, WFHTTPHeaders: { Value: { WFDictionaryFieldValueItems: [{ WFItemType: 0, WFKey: text('Authorization'), WFValue: text(out(key, 'Text')) }] }, WFSerializationType: 'WFDictionaryFieldValue' }, WFHTTPBodyType: 'File', WFFormValues: { Value: { WFDictionaryFieldValueItems: [] }, WFSerializationType: 'WFDictionaryFieldValue' }, WFRequestVariable: attach(out(body, 'Text')) }),
    act('getvalueforkey', { UUID: said, WFDictionaryKey: 'message', WFInput: attach(out(reply, 'Contents of URL')) }),
    act('notification', { UUID: randomUUID(), WFNotificationActionTitle: 'Trev’s Health', WFNotificationActionBody: text(out(said, 'Dictionary Value')), WFNotificationActionSound: false }),
  ],
};
const dir = mkdtempSync(join(tmpdir(), 'trev-')); const raw = join(dir, 'Trevs-Health.shortcut'); const to = fileURLToPath(new URL('../client/static/Trevs-Health.shortcut', import.meta.url));
try {
  writeFileSync(raw, `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0">${xml(workflow)}</plist>`);
  execFileSync('plutil', ['-lint', raw], { stdio: 'inherit' }); execFileSync('plutil', ['-convert', 'binary1', raw]); if (process.argv[2]) execFileSync('cp', [raw, process.argv[2]]);
  execFileSync('shortcuts', ['sign', '--mode', 'anyone', '--input', raw, '--output', to], { stdio: 'inherit', timeout: 60000 }); console.log(`Signed: ${to}`);
} finally { rmSync(dir, { recursive: true, force: true }); }
