import json,sys,subprocess,numpy as np
from faster_whisper import WhisperModel
m=WhisperModel("base.en",device="cpu",compute_type="int8")
out={}
for i in range(8):
    a=np.frombuffer(subprocess.run(["ffmpeg","-v","error","-i",f"work/voice/n{i}.wav","-ac","1","-ar","16000","-f","f32le","-"],capture_output=True).stdout,dtype=np.float32)
    segs,_=m.transcribe(a,word_timestamps=True,language="en")
    out[f"n{i}"]=[(w.word.strip(),round(w.start,3),round(w.end,3)) for s in segs for w in s.words]
    print(i," ".join(w[0] for w in out[f"n{i}"]))
json.dump(out,open("work/words.json","w"))
