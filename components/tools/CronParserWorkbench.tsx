"use client";
import ToolUiText from "@/components/tools/ToolUiText";
import EditableNumberInput from "@/components/ui/EditableNumberInput";


import { useState } from "react";
import {useLingxiLang} from "@/lib/lingxi-i18n";
import {toolRuntimeText} from "@/lib/tool-runtime-i18n";
import {claimToolStart,ToolAccessError,toolAccessMessage} from "@/lib/tools/commerce/tool-start-client";

type Field = { any: boolean; values: Set<number> };

function expandPart(part: string, min: number, max: number) {
  if(!/^(?:\*|\d+(?:-\d+)?)(?:\/\d+)?$/.test(part))throw new Error('INVALID_FIELD_SYNTAX');
  const values = new Set<number>();
  const [base, stepRaw] = part.split("/");
  const step = stepRaw ? Number(stepRaw) : 1;
  if (!Number.isInteger(step) || step < 1) throw new Error("INVALID_STEP");

  const addRange = (start: number, end: number) => {
    if (start < min || end > max || start > end) throw new Error("RANGE_OUT_OF_BOUNDS");
    for (let value = start; value <= end; value += step) values.add(value);
  };

  if (base === "*") addRange(min, max);
  else if (base.includes("-")) {
    const [start, end] = base.split("-").map(Number);
    addRange(start, end);
  } else {
    const value = Number(base);
    if (!Number.isInteger(value) || value < min || value > max) throw new Error("VALUE_OUT_OF_BOUNDS");
    if(stepRaw!==undefined)addRange(value,max);else values.add(value);
  }

  return values;
}

function parseField(raw: string, min: number, max: number): Field {
  const value = raw.trim();
  if (!value) throw new Error("EMPTY_FIELD");
  const values = new Set<number>();

  for (const part of value.split(",")) {
    for (const item of expandPart(part, min, max)) values.add(item);
  }

  return { any: value === "*", values };
}

function parseCron(expression: string) {
  const parts = expression.trim().split(/\s+/);
  if (parts.length !== 5) throw new Error("STANDARD_CRON_REQUIRES_5_FIELDS");

  return {
    minute: parseField(parts[0], 0, 59),
    hour: parseField(parts[1], 0, 23),
    day: parseField(parts[2], 1, 31),
    month: parseField(parts[3], 1, 12),
    weekday: parseField(parts[4], 0, 7),
  };
}

function matches(field: Field, value: number, alternate?: number) {
  return field.values.has(value) || (alternate !== undefined && field.values.has(alternate));
}

function cronMatches(date: Date, cron: ReturnType<typeof parseCron>) {
  const dayMatches = matches(cron.day, date.getDate());
  const weekdayMatches = matches(cron.weekday, date.getDay(), date.getDay() === 0 ? 7 : undefined);

  const dayRule =
    cron.day.any && cron.weekday.any
      ? true
      : cron.day.any
        ? weekdayMatches
        : cron.weekday.any
          ? dayMatches
          : dayMatches || weekdayMatches;

  return (
    matches(cron.minute, date.getMinutes()) &&
    matches(cron.hour, date.getHours()) &&
    dayRule &&
    matches(cron.month, date.getMonth() + 1)
  );
}

function nextRuns(expression: string, count = 20) {
  const cron = parseCron(expression);
  const cursor = new Date();
  cursor.setSeconds(0, 0);
  cursor.setMinutes(cursor.getMinutes() + 1);

  const output: Date[] = [];
  const limit = 366 * 24 * 60;

  for (let checked = 0; checked < limit && output.length < count; checked++) {
    if (cronMatches(cursor, cron)) output.push(new Date(cursor));
    cursor.setMinutes(cursor.getMinutes() + 1);
  }

  return output;
}

function describe(expression: string) {
  const [minute, hour, day, month, weekday] = expression.trim().split(/\s+/);
  if ([minute, hour, day, month, weekday].some((value) => value === undefined)) return "";

  if (expression === "* * * * *") return "每分钟运行";
  if (minute === "0" && hour === "*" && day === "*" && month === "*" && weekday === "*") return "每小时整点运行";
  if (/^\d+$/.test(minute) && /^\d+$/.test(hour) && day === "*" && month === "*" && weekday === "*") return `每天 ${hour.padStart(2, "0")}:${minute.padStart(2, "0")} 运行`;
  if (minute === "0" && hour === "0" && day === "*" && month === "*" && weekday === "0") return "每周日 00:00 运行";
  return "标准 5 段 Cron：分钟 小时 日 月 星期";
}

export default function CronParserWorkbench() {
  const [expression, setExpression] = useState("0 9 * * 1-5");
  const [count, setCount] = useState(10);

  const {lang}=useLingxiLang();
  const [parsed,setParsed]=useState<{ok:true;runs:Date[];description:string}|{ok:false;error:string}|null>(null);
  const [busy,setBusy]=useState(false);
  async function run(){
    if(busy)return;
    setBusy(true);setParsed(null);
    try{
      await claimToolStart("cron-parser",1);
      const runs=nextRuns(expression,Math.max(1,Math.min(50,count)));
      setParsed({ok:true,runs,description:describe(expression)});
    }catch(e){
      const code=e instanceof Error?e.message:"";
      const message=code==="STANDARD_CRON_REQUIRES_5_FIELDS"
        ?toolRuntimeText(lang,"请依次填写分钟、小时、日期、月份和星期，共五项，用空格隔开。","Enter five fields separated by spaces: minute, hour, day, month and weekday.")
        :code==="VALUE_OUT_OF_BOUNDS"||code==="RANGE_OUT_OF_BOUNDS"
        ?toolRuntimeText(lang,"数值超出范围。分钟为 0–59，小时为 0–23，日期为 1–31，月份为 1–12，星期为 0–7；范围起点不能大于终点。","A value is out of range. Use minutes 0–59, hours 0–23, days 1–31, months 1–12 and weekdays 0–7. A range must start at or below its end.")
        :code==="INVALID_STEP"
        ?toolRuntimeText(lang,"间隔请填写大于零的整数，例如 */15 表示每隔十五分钟。","Use a positive whole number for the interval; */15 means every fifteen minutes in the minute field.")
        :toolRuntimeText(lang,"请检查填写格式。可以使用数字、星号、逗号、范围和间隔，例如 */15 9-18 * * 1-5。","Check the expression format. Use numbers, *, lists, ranges and intervals, for example */15 9-18 * * 1-5.");
      setParsed({ok:false,error:e instanceof ToolAccessError?toolAccessMessage(lang,e.code):message});
    }finally{setBusy(false)}
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {[
          ["* * * * *","每分钟","Every minute"],
          ["*/15 * * * *","每十五分钟","Every 15 minutes"],
          ["0 9 * * *","每天上午九点","Daily at 9 am"],
          ["0 9 * * 1-5","工作日上午九点","Weekdays at 9 am"],
        ].map(([value,zh,en])=><button key={value} type="button" disabled={busy} onClick={()=>{setExpression(value);setParsed(null)}} className="rounded-full border border-[var(--lx-line)] px-3 py-2 text-sm disabled:opacity-50">{toolRuntimeText(lang,zh,en)}</button>)}
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
        <label className="text-sm">
          <ToolUiText text="Cron 表达式" />
          <input
            value={expression}
            disabled={busy}
            onChange={(event) => {setExpression(event.target.value);setParsed(null)}}
            className="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-4 py-3 font-mono"
          />
        </label>
        <label className="text-sm">
          <ToolUiText text="显示次数" />
          <EditableNumberInput
            type="number"
            min={1}
            max={50}
            value={count}
            disabled={busy}
            onChange={(event) => {setCount(Number(event.target.value) || 10);setParsed(null)}}
            className="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] px-3 py-3"
          />
        </label>
      </div>

      <div className="grid grid-cols-5 gap-2 text-center text-xs text-[var(--lx-muted)]">
        {["分钟", "小时", "日", "月", "星期"].map((item) => (
          <span key={item} className="rounded-lg bg-[var(--lx-soft)] p-2"><ToolUiText text={item}/></span>
        ))}
      </div>

      <p className="text-xs leading-5 text-[var(--lx-muted)]">
        {toolRuntimeText(lang,"可以直接选择常用时间，也可以填写五项表达式，例如","Choose a preset or enter a five-field expression, such as")} <code>*/15 9-18 * * 1-5</code>{toolRuntimeText(lang,"。结果使用你设备的时区，暂不支持六项或七项表达式。",". Times use your device’s time zone. Six- and seven-field expressions are not supported.")}
      </p>

      <button type="button" disabled={busy} onClick={()=>void run()}
        className="rounded-xl bg-[var(--lx-ink)] px-5 py-3 text-sm font-medium text-[var(--lx-bg)] disabled:opacity-50">
        {{zh:"开始解析",en:"Run",ja:"解析する",ko:"실행",fr:"Exécuter",de:"Ausführen",es:"Ejecutar",pt:"Executar",ar:"تنفيذ"}[lang]||"Run"}
      </button>
      {parsed?.ok ? (
        <>
          <div className="rounded-xl bg-[var(--lx-soft)] p-4 text-sm">
            <ToolUiText text={parsed.description}/>
          </div>
          <ol className="space-y-2">
            {parsed.runs.map((date, index) => (
              <li
                key={date.toISOString()}
                className="grid grid-cols-[36px_1fr] gap-3 rounded-xl border border-[var(--lx-line)] p-3 text-sm"
              >
                <span className="text-[var(--lx-faint)]">{index + 1}</span>
                <div>
                  <div className="font-mono">{date.toLocaleString()}</div>
                  <div className="mt-1 text-xs text-[var(--lx-faint)]">{date.toISOString()}</div>
                </div>
              </li>
            ))}
          </ol>
          {!parsed.runs.length && (
            <p className="text-sm text-[var(--lx-muted)]">
              <ToolUiText text="未来 366 天没有找到匹配时间。" />
            </p>
          )}
        </>
      ) : parsed ? (
        <p className="rounded-xl border border-[var(--lx-danger)] p-4 text-sm text-[var(--lx-danger)]">
          <ToolUiText text="无法解析：" />{parsed.error}
        </p>
      ) : null}
    </div>
  );
}
