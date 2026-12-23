import dayjs from "dayjs";
import timezone from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";

dayjs.extend(utc);
dayjs.extend(timezone);

const DATE_TIME = "YYYY-MM-DD HH:mm:ss";
const ZONE = "Asia/Shanghai";

export function formatDateTime(value: Date) {
  return dayjs(value).tz(ZONE).format(DATE_TIME);
}

export function formatDates<T>(value: T): T {
  return formatValue(value) as T;
}

function formatValue(value: unknown): unknown {
  if (value instanceof Date) {
    return formatDateTime(value);
  }
  if (Array.isArray(value)) {
    return value.map(formatValue);
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, formatValue(item)]));
  }
  return value;
}
