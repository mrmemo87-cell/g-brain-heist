import json,subprocess,numpy as np,glob,os
from faster_whisper import WhisperModel
m=WhisperModel("base.en",device="cpu",compute_type="int8")
out={}
for f in sorted(glob.glob("work/voice/l??.wav")):
    k=os.path.basename(f)[:3]
    a=np.frombuffer(subprocess.run(["ffmpeg","-v","error","-i",f,"-ac","1","-ar","16000","-f","f32le","-"],capture_output=True).stdout,dtype=np.float32)
    segs,_=m.transcribe(a,word_timestamps=True,language="en")
    out[k]=[(w.word.strip(),round(w.start,3),round(w.end,3)) for s in segs for w in s.words]
    print(k," ".join(w[0] for w in out[k]),flush=True)
json.dump(out,open("work/words.json","w"))
