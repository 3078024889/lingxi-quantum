/** Excel 1900/1904 systems; serial 60 is the fictional 1900-02-29. */
export function excelSerialToDate(serial: number, system1904: boolean): Date | null {
  if (!Number.isFinite(serial) || (!system1904 && Math.floor(serial) === 60)) return null;
  const base=system1904?Date.UTC(1904,0,1):Date.UTC(1899,11,31);
  const days=serial-(!system1904&&serial>=61?1:0);
  const date=new Date(base+days*86_400_000);
  return Number.isNaN(date.getTime())?null:date;
}
