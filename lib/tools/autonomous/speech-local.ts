/** Speech synthesis runs on the device; only public model assets are downloaded. */
import {awaitLocalOperation,splitTranslationText} from './translation-local';
const SPEECH_MODEL='Xenova/speecht5_tts';
const SPEECH_REVISION='1723781b8ce2d02f0400c8337be04ae8ee3d6d56';
const SPEAKER_URL='https://huggingface.co/datasets/Xenova/transformers.js-docs/resolve/542437c29cc5273cfd29e25c77696f2b349badd7/speaker_embeddings.bin';
let synthesizer:ReturnType<typeof loadLocalVoice>|undefined;

async function loadVoiceEmbedding(){
 const local=await fetch(`/models/${SPEECH_MODEL}/speaker_embeddings.bin`);
 const response=local.status===404?await fetch(SPEAKER_URL):local;
 if(!response.ok)throw Error('LOCAL_VOICE_SPEAKER_UNAVAILABLE');
 return response.arrayBuffer();
}

async function loadLocalVoice(){
 const {env,AutoTokenizer,SpeechT5ForTextToSpeech,AutoModel,Tensor}=await import('@huggingface/transformers');
 if(env.backends?.onnx?.wasm)env.backends.onnx.wasm.numThreads=1;
 env.allowLocalModels=true;
 env.localModelPath='/models/';
 env.useBrowserCache=true;
 const [tokenizer,model,vocoder,speakerBytes]=await Promise.all([
  AutoTokenizer.from_pretrained(SPEECH_MODEL,{revision:SPEECH_REVISION}),
  SpeechT5ForTextToSpeech.from_pretrained(SPEECH_MODEL,{device:'wasm',dtype:'q8',revision:SPEECH_REVISION}),
  AutoModel.from_pretrained('Xenova/speecht5_hifigan',{device:'wasm',dtype:'fp32',revision:'cf980c3610d7b7f20919960031066ef7905737bd'}),
  loadVoiceEmbedding(),
 ]);
 const speaker=new Float32Array(speakerBytes);
 if(speaker.length!==512||!speaker.every(Number.isFinite))throw Error('LOCAL_VOICE_SPEAKER_INVALID');
 const embedding=new Tensor('float32',speaker,[1,512]);
 const speechModel=model as InstanceType<typeof SpeechT5ForTextToSpeech>;
 return async (text:string)=>{
  const {input_ids}=tokenizer(text);
  const {waveform}=await speechModel.generate_speech(input_ids,embedding,{vocoder});
  if(!(waveform?.data instanceof Float32Array)||!waveform.data.length)throw Error('LOCAL_VOICE_EMPTY');
  return new Float32Array(waveform.data);
 };
}
export function pcmToWav(samples:Float32Array,rate:number){
 if(!Number.isInteger(rate)||rate<=0||!samples.length)throw Error('LOCAL_VOICE_EMPTY');
 const buffer=new ArrayBuffer(44+samples.length*2),view=new DataView(buffer);
 const label=(offset:number,text:string)=>{for(let i=0;i<text.length;i++)view.setUint8(offset+i,text.charCodeAt(i))};
 label(0,'RIFF');view.setUint32(4,36+samples.length*2,true);label(8,'WAVE');label(12,'fmt ');
 view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);
 view.setUint32(24,rate,true);view.setUint32(28,rate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);
 label(36,'data');view.setUint32(40,samples.length*2,true);
 samples.forEach((value,index)=>{const x=Math.max(-1,Math.min(1,Number.isFinite(value)?value:0));view.setInt16(44+index*2,Math.round(x*(x<0?32768:32767)),true)});
 return new Blob([buffer],{type:'audio/wav'});
}
export async function synthesizeLocal(text:string,language:string,voice?:string):Promise<Blob>{
 if(language==='zh'){
  // Chinese dubbing via Kokoro-82M ONNX (same engine as /tools/text-to-speech).
  if(!text.trim()||text.length>40000)throw Error('LOCAL_VOICE_TEXT_INVALID');
  const {splitTtsSegments,synthesizeSegments}=await import('@/lib/tools/tts/tts-engine');
  const result=await synthesizeSegments(splitTtsSegments(text),{voice:voice||'zm_yunxi',speed:1,pitch:0});
  return result.wav;
 }
 if(language!=='en')throw Error('LOCAL_VOICE_LANGUAGE_UNSUPPORTED');
 if(!text.trim()||text.length>40000)throw Error('LOCAL_VOICE_TEXT_INVALID');
 if(!synthesizer)synthesizer=loadLocalVoice().catch(error=>{synthesizer=undefined;throw error});
 const synthesize=await awaitLocalOperation(synthesizer,undefined,300_000),parts:Float32Array[]=[];
 // Bound the model context; never silently truncate a long narration.
 for(const part of splitTranslationText(text,200)){
  if(!part.trim())continue;
  parts.push(await awaitLocalOperation(synthesize(part),undefined,120_000));
 }
 const audio=new Float32Array(parts.reduce((n,part)=>n+part.length,0));let offset=0;
 for(const part of parts){audio.set(part,offset);offset+=part.length}
 return pcmToWav(audio,16000);
}
