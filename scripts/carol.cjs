// Optional when changing the score. The normal build uses the checked-in MP3.
const {readFileSync}=require('node:fs');
const {execFileSync}=require('node:child_process');
const {runInNewContext}=require('node:vm');
const Music=runInNewContext(readFileSync('web/music.js','utf8')+'\nSLMusic',{Blob,Math});
(async()=>{
  const pcm=Buffer.from(await Music.wav().arrayBuffer());
  execFileSync('ffmpeg',['-loglevel','error','-y','-i','pipe:0','-map_metadata','-1',
    '-af','highpass=f=70,volume=12dB','-c:a','libmp3lame','-q:a','5','-ac','1','art/noel.mp3'],{input:pcm});
})().catch(error=>{console.error(error);process.exitCode=1;});
