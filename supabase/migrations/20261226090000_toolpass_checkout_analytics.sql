alter table public.tool_events drop constraint if exists tool_events_event_type_check;

alter table public.tool_events add constraint tool_events_event_type_check check (event_type in (
  'tool_open', 'file_selected', 'process_started', 'process_completed',
  'process_failed', 'export_clicked', 'export_paid', 'tool_search',
  'pass_offer_selected', 'pass_tool_clicked', 'pass_checkout_started'
)) not valid;
