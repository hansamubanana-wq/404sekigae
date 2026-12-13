import numpy as np, subprocess, json, pathlib
out={}
for name,bpm,phase,bar,offset in [('main',110,.285,4,0),('tension',90,.025,2,0),('finale',125,.245,2,1)]:
 sr=22050; x=np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',f'media/bgm_{name}.m4a','-ac','1','-ar',str(sr),'-f','f32le','-']),dtype=np.float32)
 hop=110; n=1024; frames=np.lib.stride_tricks.sliding_window_view(np.pad(x,(n//2,n//2)),n)[::hop]; mag=np.abs(np.fft.rfft(frames*np.hanning(n),axis=1)); freq=np.fft.rfftfreq(n,1/sr)
 bands=[]
 for lo,hi in [(35,150),(150,1200),(1200,8000)]:
  a=np.log1p(mag[:,(freq>=lo)&(freq<hi)]*4); flux=np.maximum(0,np.diff(a,axis=0,prepend=a[:1])).mean(axis=1); flux/=np.percentile(flux,95)+1e-9; bands.append(flux)
 times=np.arange(len(frames))*hop/sr; step=60/bpm/2
 combined=.35*bands[0]+.45*bands[1]+.20*bands[2]
 result=[]
 for j in range(-1,int((len(x)/sr-phase)/step)+1):
  nominal=phase+j*step
  if nominal<0:continue
  ids=np.where(abs(times-nominal)<=.045)[0]
  if not len(ids):continue
  k=ids[np.argmax(combined[ids])]
  strength=float(combined[k])
  # Preserve a musically stable grid on weak/silent beats, rather than chasing noise.
  t=float(times[k]) if strength>=.35 else nominal
  result.append([round(t,4),round(strength,3),j, int(j%2==0 and (j//2-offset)%bar==0)])
 out[name]={'bpm':bpm,'phase':phase,'duration':round(len(x)/sr,6),'hits':result}
 print(name,len(result),'strong',sum(v[3] for v in result),'median',round(float(np.median([v[1] for v in result if v[3]])),2))
pathlib.Path('director-accent-map.js').write_text('"use strict";\n// Decoded BGM: multiband spectral onset strength, half-beat index, selected metrical accent.\nconst DirectorAccentMap='+json.dumps(out,separators=(',',':'))+';\nif(typeof module!=="undefined")module.exports=DirectorAccentMap;\n',encoding='utf-8')