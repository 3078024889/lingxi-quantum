import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {dirname, join} from 'node:path';
import test from 'node:test';
import {pathToFileURL} from 'node:url';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const corePath = require.resolve('@ffmpeg/core');

function loadModule(path, dependencies = {}) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  const {outputText} = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.CommonJS}});
  const exports = {};
  new Function('exports', 'require', outputText)(exports, name => dependencies[name]);
  return exports;
}

test('browser FFmpeg retains variable-rate frames when reencoding or adding dubbed audio', async () => {
  const oldSelf = globalThis.self;
  globalThis.self = {location: {href: pathToFileURL(corePath).href}};
  try {
    const core = await require(corePath)({wasmBinary: readFileSync(join(dirname(corePath), 'ffmpeg-core.wasm'))});
    let log = [];
    core.setLogger(({message}) => log.push(message));
    const exec = (...args) => {
      log = [];
      let code;
      try { code = core.exec(...args); }
      catch (error) { throw new Error(`${args.join(' ')}\n${log.slice(-6).join('\n')}`, {cause: error}); }
      core.reset();
      return code;
    };
    const run = (...args) => assert.equal(exec(...args), 0, log.join('\n'));
    const timestamps = name => {
      run('-i', name, '-map', '0:v:0', '-fps_mode:v', 'passthrough', '-enc_time_base:v', '-1',
        '-f', 'framemd5', 'frames.txt');
      const output = core.FS.readFile('frames.txt', {encoding: 'utf8'});
      const [, numerator, denominator] = output.match(/#tb 0: (\d+)\/(\d+)/);
      return output.split('\n').filter(line => /^\d/.test(line))
        .map(line => Number(line.split(',')[2]) * Number(numerator) / Number(denominator));
    };
    run('-f', 'lavfi', '-i', 'testsrc2=size=96x64:rate=30:duration=2', '-vf',
      "select='not(mod(n,2))+not(mod(n,7))'", '-fps_mode', 'passthrough', '-c:v', 'libvpx', 'source.webm');
    log = [];
    const original = timestamps('source.webm');
    assert.ok(original.length > 25 && original.length < 60);
    const frameTiming = loadModule('../lib/tools/media/video-frame-timing.ts');
    const runtime = {
      createFfmpegRuntime: async () => ({
        writeFile: async (name, data) => core.FS.writeFile(name, data),
        readFile: async (name, encoding) => core.FS.readFile(name, {encoding: encoding || 'binary'}),
        exec: async args => exec(...args),
        ffprobe: async args => {
          const code = core.ffprobe(...args);
          core.reset();
          return code;
        },
        terminate() {},
      }),
    };
    const deps = {
      '@ffmpeg/util': {fetchFile: async blob => new Uint8Array(await blob.arrayBuffer())},
      '@/lib/tools/media/runtime': runtime,
      './runtime': runtime,
      './video-frame-timing': frameTiming,
    };
    const {muxTranslatedVideo} = loadModule('../lib/tools/media/video-translate-client.ts', deps);
    const video = new File([core.FS.readFile('source.webm')], 'source.webm', {type: 'video/webm'});
    run('-f', 'lavfi', '-i', 'sine=duration=0.4', 'voice.wav');
    const voice = new Blob([core.FS.readFile('voice.wav')], {type: 'audio/wav'});
    run('-f', 'lavfi', '-i', "aevalsrc='if(gte(t,2.1),0.2*sin(2*PI*440*t),0)':duration=3", 'long-voice.wav');
    const longVoice = new Blob([core.FS.readFile('long-voice.wav')], {type: 'audio/wav'});
    const subtitles = '1\n00:00:00,100 --> 00:00:00,500\nExample';
    for (const [name, dubbedAudio] of [['short-dub.mp4', voice], ['long-dub.mp4', longVoice]]) {
      const blob = await muxTranslatedVideo({video, subtitles, language: 'eng', duration: 2, dubbedAudio});
      core.FS.writeFile(name, new Uint8Array(await blob.arrayBuffer()));
      log = [];
      const actual = timestamps(name);
      assert.equal(actual.length, original.length, name);
      assert.ok(actual.every((time, index) => Math.abs(time - original[index]) <= 0.001), name);
    }
    run('-ss', '1.5', '-i', 'long-dub.mp4', '-map', '0:a:0', '-f', 's16le', 'tail.pcm');
    const tail = core.FS.readFile('tail.pcm');
    assert.ok(new Int16Array(tail.buffer, tail.byteOffset, tail.byteLength / 2).some(sample => Math.abs(sample) > 100),
      'the portion of the original dubbing beyond the video duration must remain audible');
    run('-i', 'source.webm', '-vf', 'transpose=1', '-c:v', 'libx264',
      ...frameTiming.PRESERVE_VIDEO_FRAME_TIMING, 'rotated.mp4');
    assert.deepEqual(timestamps('rotated.mp4'), original);
  } finally {
    if (oldSelf === undefined) delete globalThis.self;
    else globalThis.self = oldSelf;
  }
});
