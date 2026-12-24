/** Cryptographic password generation. Nothing is persisted or transmitted. */
export type PasswordOptions={
 length?:number;lower?:boolean;upper?:boolean;digits?:boolean;symbols?:boolean;
 excludeAmbiguous?:boolean;requireEach?:boolean;
};
const SETS={
 lower:"abcdefghijkmnopqrstuvwxyz",
 upper:"ABCDEFGHJKLMNPQRSTUVWXYZ",
 digits:"23456789",
 symbols:"!@#$%*-_=+?",
 ambiguousLower:"l",ambiguousUpper:"IO",ambiguousDigits:"01",
};
function setsFor(o:PasswordOptions):string[]{
 const sets:string[]=[];
 if(o.lower!==false)sets.push(SETS.lower+(o.excludeAmbiguous?"":SETS.ambiguousLower));
 if(o.upper!==false)sets.push(SETS.upper+(o.excludeAmbiguous?"":SETS.ambiguousUpper));
 if(o.digits!==false)sets.push(SETS.digits+(o.excludeAmbiguous?"":SETS.ambiguousDigits));
 if(o.symbols)sets.push(SETS.symbols);
 return sets.length?sets:[SETS.lower];
}
function pick(chars:string,random:Pick<Crypto,"getRandomValues">):string{
 const threshold=256-(256%chars.length);
 for(;;){
  const bytes=random.getRandomValues(new Uint8Array(32));
  for(const byte of bytes)if(byte<threshold)return chars[byte%chars.length];
 }
}
function shuffle(items:string[],random:Pick<Crypto,"getRandomValues">):string[]{
 for(let i=items.length-1;i>0;i--){
  const threshold=256-(256%(i+1));let j=-1;
  while(j<0){const b=random.getRandomValues(new Uint8Array(16));for(const byte of b)if(byte<threshold){j=byte%(i+1);break}}
  [items[i],items[j]]=[items[j],items[i]];
 }
 return items;
}
export function generatePasswordWith(options:PasswordOptions={},random:Pick<Crypto,"getRandomValues">=globalThis.crypto):string{
 const length=Math.min(128,Math.max(4,Math.floor(options.length??20)));
 const sets=setsFor(options),all=sets.join("");
 const chars:string[]=[];
 if(options.requireEach!==false&&length>=sets.length)for(const set of sets)chars.push(pick(set,random));
 while(chars.length<length)chars.push(pick(all,random));
 return shuffle(chars,random).join("");
}
/** Backward compatible: 8–128 chars, mixed classes. */
export function generatePassword(length:number,random:Pick<Crypto,"getRandomValues">=globalThis.crypto){
 if(!Number.isInteger(length)||length<8||length>128)throw new RangeError("PASSWORD_LENGTH");
 return generatePasswordWith({length,lower:true,upper:true,digits:true,symbols:true,excludeAmbiguous:true},random);
}
const WORDS=("apple river stone cloud forest ocean mountain silver golden copper velvet harbor meadow thunder willow marble crystal ember falcon garden harvest island jungle kettle lantern magnet needle orchard pepper quartz rocket saddle temple umbrella valley walnut yellow zephyr anchor beacon canyon desert engine feather glacier horizon ivory jasmine karma lemon meteor nectar onyx pioneer quiver raven saffron timber urban violet whisper xenon yonder zenith almond breeze cobalt dolphin eclipse fable granite hazel indigo juniper koala lagoon mosaic nutmeg opal pebble quill rowan solar topaz ursula vesper wicker yarrow zinc atlas birch cedar delta elm fern grove heather iris jade kelp linden maple nutmeg olive pine quince reed sage thistle umber vine wren yucca zinnia amber basalt citron damson elder fig garnet holly ilex jonquil kumquat laurel myrrh nard oleander poppy").split(" ");
export function generatePassphrase(words=4,separator="-",addNumber=true,random:Pick<Crypto,"getRandomValues">=globalThis.crypto):string{
 const count=Math.min(10,Math.max(3,Math.floor(words)));
 const picked=Array.from({length:count},()=>{const b=random.getRandomValues(new Uint8Array(2));return WORDS[((b[0]<<8)+b[1])%WORDS.length]});
 const base=picked.join(separator);
 return addNumber?base+separator+String(10+Math.floor(random.getRandomValues(new Uint8Array(1))[0]/256*90)):base;
}
export type PasswordStrength={bits:number;level:0|1|2|3|4;crackYears:number};
export function passwordStrength(password:string,options?:PasswordOptions):PasswordStrength{
 let pool=0;
 if(/[a-z]/.test(password))pool+=26;
 if(/[A-Z]/.test(password))pool+=26;
 if(/\d/.test(password))pool+=10;
 if(/[^A-Za-z0-9]/.test(password))pool+=32;
 if(options)pool=setsFor(options).join("").length;
 const bits=password.length===0||pool===0?0:Math.round(password.length*Math.log2(pool));
 const level=(bits<40?0:bits<60?1:bits<80?2:bits<110?3:4) as PasswordStrength["level"];
 // Offline fast-hash attack assumption: 1e10 guesses/second, average half keyspace.
 const crackYears=bits===0?0:Math.pow(2,bits-1)/1e10/31557600;
 return{bits,level,crackYears};
}
