import {siaiBrandIconPath} from '@/lib/siai-brand-icon-ids';

export function ProductMark({id, size = 40}:{id: string; size?: number}) {
  const src = siaiBrandIconPath(id);
  return src ? <img className="siai-v3-logo" src={src} alt="" width={size} height={size} decoding="async"/> : null;
}
