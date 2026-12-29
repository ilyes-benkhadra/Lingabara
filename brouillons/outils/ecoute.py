# ecoute.py : fait relire par Whisper small les sons dont le texte contient un chiffre (A2 et B1, en et de)
import json,re,sys,os,subprocess
import numpy as np, sherpa_onnx as so
os.chdir('/home/user/lingabara')
M='/root/dl/models/sherpa-onnx-whisper-small/small-'
for lang in sys.argv[1:]:
    r=so.OfflineRecognizer.from_whisper(encoder=M+'encoder.int8.onnx',decoder=M+'decoder.int8.onnx',tokens=M+'tokens.txt',language=lang,num_threads=2)
    for x in json.load(open('build/clips.json')):
        p=f"build/audio/{lang}/{x['key']}.mp3"
        if x['lang']!=lang or x['level'] not in('a2','b1') or not re.search(r'\d',x['text']) or not os.path.exists(p): continue
        a=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',p,'-f','s16le','-ar','16000','-ac','1','-'],capture_output=True).stdout,'<i2').astype(np.float32)/32768
        s=r.create_stream(); s.accept_waveform(16000,np.concatenate([np.zeros(6400,np.float32),a,np.zeros(6400,np.float32)])); r.decode_stream(s)
        print(x['level'],x['lesson'],x['text'],'=>',s.result.text)
