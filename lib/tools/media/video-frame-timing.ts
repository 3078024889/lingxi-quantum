// FFmpeg 5.1: keep each video frame's timestamp and use the input time base.
// Use an explicit fps filter instead only when the user requests a new frame rate.
export const PRESERVE_VIDEO_FRAME_TIMING = ["-fps_mode:v", "passthrough", "-enc_time_base:v", "-1"] as const;
