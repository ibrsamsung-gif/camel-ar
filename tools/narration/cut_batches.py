"""يقص تسجيلات الدفعات (مثل lion_kids.mp3) إلى مقاطع عند وقفات الثانيتين، حسب recording_manifest.json.

  python3 tools/narration/cut_batches.py <مجلد التسجيلات> <مجلد المقاطع>

يكتب <النموذج>_<الفئة>_<المقطع>.wav، وهو الاسم الذي يقبله tools/lab/build_narration.py. للحيوانات والقمر احذف اسم النموذج من أوله.
آخر الملف إصلاح خاص بتسجيلات 2026-12-28. يحتاج إلى ffmpeg.
"""
import json,subprocess,re,pathlib,sys
M=json.loads((pathlib.Path(__file__).parent/'recording_manifest.json').read_text()); A=sys.argv[1].rstrip('/')+'/'; O=pathlib.Path(sys.argv[2]); O.mkdir(parents=True,exist_ok=True)
idx=[]
for f,m in M.items():
    if not pathlib.Path(A+f).exists(): continue
    n=list(m['clips'])
    log=subprocess.run(['ffmpeg','-hide_banner','-i',A+f,'-af','silencedetect=n=-50dB:d=1.5','-f','null','-'],capture_output=True,text=True).stderr
    s=[(float(e)-float(d),float(e)) for e,d in re.findall(r'silence_end: ([\d.]+) \| silence_duration: ([\d.]+)',log)]
    tot=float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',A+f],capture_output=True,text=True).stdout)
    s=[x for x in s if x[0]>.3 and x[1]<tot-.3]; assert len(s)==len(n)-1,(f,len(s),len(n))
    for c,a,b in zip(n,[0]+[e-.12 for _,e in s],[x+.3 for x,_ in s]+[tot]):
        o=O/(f'TEST_{f[:-4]}_{c}.wav' if f[:4]=='test' else f"{m['model']}_{m['level']}_{c}.wav")
        subprocess.run(['ffmpeg','-v','error','-y','-ss',str(a),'-to',str(b),'-i',A+f,'-af',f'afade=in:d=0.03,afade=out:st={b-a-.12}:d=0.12','-ac','1',o],check=True)
        idx.append(dict(id=o.stem,file=f,level=m['level'],model=m['model'],clip=c,text=m['clips'][c],dur=round(b-a,2),start=round(a,2)))
(O/'clips.json').write_text(json.dumps(idx,ensure_ascii=False))
r=sorted((x['dur']/len(re.sub('[^ء-ي]','',x['text'])),x['id'],x['dur']) for x in idx); print(len(idx),'مقطعًا. الأقصر والأطول قياسًا إلى نصه:',r[:4],r[-4:])
# تسجيلان وُضعت فيهما وقفة الثانيتين في غير مكانها: نعيد القص عند حدود الجمل
def piece(f,parts,o,gap=.4):
    if not pathlib.Path(A+f).exists(): return
    fs=''.join(f'[0:a]atrim={a}:{b},asetpts=PTS-STARTPTS,afade=in:d=0.02,afade=out:st={b-a-.05}:d=0.05,apad=pad_dur={gap if i<len(parts)-1 else .05}[p{i}];' for i,(a,b) in enumerate(parts))
    subprocess.run(['ffmpeg','-v','error','-y','-i',A+f,'-filter_complex',fs+''.join(f'[p{i}]' for i in range(len(parts)))+f'concat=n={len(parts)}:v=0:a=1','-ac','1',O/o],check=True)
piece('horse_school.mp3',[(35.71,40.6),(42.42,46.75)],'horse_school_foot.wav')
piece('horse_school.mp3',[(46.77,56.06),(57.87,61.15)],'horse_school_leg.wav',.3)
piece('horse_school.mp3',[(61.2,66.4)],'horse_school_quiz.wav')
piece('water_school_2.mp3',[(55.26,56.33),(58.13,61.33)],'water_school_quiz.wav')
piece('water_school_2.mp3',[(61.42,65.95)],'water_school_quiz2.wav')
