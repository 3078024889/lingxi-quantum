// Website and Mini Programs share the same temp-mail policy.
// Free rule (2026-12-24): 1 free use per tool / account / IP per day;
// admin accounts get 10 per tool per day for testing. Beyond that the
// ToolPass is the recommended path.
export const TEMP_MAIL_BATCH_SALES_ENABLED = true;
export const TEMP_MAIL_FREE_DAILY_LIMIT = 1;
export const TEMP_MAIL_ADMIN_DAILY_LIMIT = 10;
export const TEMP_MAIL_TTL_OPTIONS_MINUTES = [10, 60, 1440] as const;
export const TEMP_MAIL_FREE_TTL_MINUTES = 10;
