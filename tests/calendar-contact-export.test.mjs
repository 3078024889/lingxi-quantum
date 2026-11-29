import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const exports={};new Function('exports',ts.transpileModule(readFileSync(new URL('../lib/tools/shared/calendar-contact.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports);
const {calendarToCsv,contactsToCsv}=exports;
test('calendar CSV preserves source timing, timezones, escaped newlines and protects formula-like titles',()=>{
 const raw='BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:audit-1\r\nSUMMARY:=1+1\r\nDTSTART;TZID=Asia/Shanghai:20261201T090000\r\nDTEND;TZID=Asia/Shanghai:20261201T100000\r\nDESCRIPTION:Hello\\nSecond line\r\nEND:VEVENT\r\nEND:VCALENDAR';
 const csv=calendarToCsv(raw);
 assert.ok(csv.includes('"\t=1+1"'));assert.ok(csv.includes('"20261201T090000"'));
 assert.ok(csv.includes('"Asia/Shanghai","Asia/Shanghai"'));assert.ok(csv.includes('"Hello\nSecond line"'));
});
test('contacts export protects formula prefixes and keeps quoting, phone numbers and multiline names intact',()=>{
 for(const name of ['=1+1','+1+1','-1+1','@SUM(1)','＝1+1','＋1','－1','＠test','  =1+1']){
  const csv=contactsToCsv(`BEGIN:VCARD\nVERSION:3.0\nFN:${name}\nTEL:+8613800000000\nEMAIL:tester@example.com\nEND:VCARD`);
  assert.ok(csv.includes('"\t'+name+'"'),name);assert.ok(csv.includes('"\t+8613800000000"'));
 }
 const escaped=contactsToCsv('BEGIN:VCARD\nVERSION:3.0\nFN:Alice\\, "Team"\\n中文\nEND:VCARD');
 assert.ok(escaped.includes('"Alice, ""Team""\n中文"'));
 assert.throws(()=>contactsToCsv('BEGIN:VCARD\nFN:Unfinished'),/NO_COMPLETE_CONTENT_RECORDS/);
});
