import {SIAI_ICON_BY_ID} from '@/lib/siai-brand-icon-ids';

export function ProductMark({id, size = 40}:{id: string; size?: number}) {
  const icon = SIAI_ICON_BY_ID[id];
  return icon ? <img className="siai-v3-logo" src={'/siai-brand-icons/'+icon+'.svg'} alt="" width={size} height={size} decoding="async"/> : null;
}
