from zipfile import ZipFile, ZIP_DEFLATED
from pathlib import Path
from xml.sax.saxutils import escape
import re, shutil

OUT = Path(__file__).parent / "resources" / "timetable-generator-presentation.pptx"
TMP = Path("/tmp/timetable_pptx_parts")
if TMP.exists(): shutil.rmtree(TMP)
(TMP / "ppt/slides/_rels").mkdir(parents=True)
(TMP / "ppt/notesSlides/_rels").mkdir(parents=True)
(TMP / "ppt/notesMasters/_rels").mkdir(parents=True)
(TMP / "ppt/slideLayouts/_rels").mkdir(parents=True)
(TMP / "ppt/slideMasters/_rels").mkdir(parents=True)
(TMP / "ppt/theme").mkdir(parents=True)
(TMP / "ppt/media").mkdir(parents=True)
(TMP / "_rels").mkdir(parents=True)
(TMP / "ppt").mkdir(exist_ok=True)
(TMP / "docProps").mkdir(exist_ok=True)

W, H = 12192000, 6858000
slides = [
 ("THE HIDDEN COST OF MANUAL SCHEDULING", "Before there is a timetable, there is a maze of decisions.", [
  "Which groups are active this month?", "Who is available on each date?", "Who can teach each topic?", "Who is covering shared help sessions?", "Which holidays interrupt the plan?", "Is anyone double-booked?", "Will the result stay within budget?"], "A month of scheduling becomes repeated checking, copying, and correcting. The risk is not just time. It is missed conflicts, uneven workloads, and last-minute changes."),
 ("Timetable Generator", "Turn a fragile manual process into a repeatable planning workflow.", [
  "Capture the rules once", "Keep master data organised", "Plan any month or grouped period", "Resolve holiday decisions visibly", "Generate a valid, deterministic and fair allocation", "Publish with an audit trail"], "The Timetable Generator brings the inputs, constraints, allocation logic, review, and publishing into one place. It makes the reasoning visible instead of hiding it in spreadsheets and messages."),
 ("THREE DOORS. ONE COMPLETE WORKFLOW.", "Choose the door that answers the question in front of you.", ["01  SYSTEM SETTINGS\nThe rules", "02  MASTER DATA\nThe building blocks", "03  TIMETABLE GENERATION\nThe decision engine"], "Think of the application as three doors. Door 1 defines the rules. Door 2 stores the reusable facts. Door 3 turns those facts into a timetable."),
 ("DOOR 2  ·  MASTER DATA", "The reusable building blocks behind every planning month.", ["TOPICS\nMain Topics → Sub Topics", "INSTRUCTORS\nRoles · rates · skills · availability", "GROUPS\nStart month · preferred days", "HOLIDAYS\nCategories · dates · recurring rules"], "Door 2 opens onto the master data. Topics describe what is taught. Instructors describe who can teach and help. Groups describe who is learning. Holidays describe when sessions cannot run. Zoom into each block, then return to the complete picture."),
 ("DOOR 1  ·  SYSTEM SETTINGS", "The rules that shape every generated timetable.", ["Session time\nStart and end time with timezone", "Weekend timetable\nInclude or exclude Saturday and Sunday", "Main topics per month\nMinimum and maximum", "Help coverage\nRequired help instructors by weekday", "Instructor pay display\nPurposefully skipped in generated timetable views"], "Door 1 is the control panel. It sets the session window, weekend behaviour, topic limits, and help coverage. Instructor rates still support budget calculations, but showing pay in generated timetable views is purposefully skipped."),
 ("DOOR 3  ·  TIMETABLE GENERATION", "From planning month to a reviewed, publishable schedule.", ["1  Select the planning month and budget", "2  Build Group Plans\nGroups · topics · ordered lesson parts · optional preferred instructor", "3  Resolve holiday flags\nMove or skip affected sessions", "4  Generate\nValid · deterministic · fairly distributed · within budget", "5  Review before publishing"], "Door 3 is where the work comes together. The user selects a month, describes the Group Plans, resolves holiday flags, and then generates. The goal is not merely cheap and clash-free. It is fair, repeatable, and within budget."),
 ("THREE VIEWS OF THE SAME TRUTH", "One generated timetable, three useful perspectives.", ["INSTRUCTOR VIEW\nEach instructor sees their teaching and help sessions.", "GROUP VIEW\nEach group sees its teaching sessions and shared help sessions.", "OVERALL VIEW\nThe complete calendar shows groups, topics and assigned instructors."], "The generated timetable can be understood from three perspectives. The overall view coordinates the month. The instructor view supports each person's workload. The group view gives students a clear learning schedule. Pay visibility follows the System Settings choice."),
 ("PUBLISHING DOES NOT END THE STORY", "Real life can change after the timetable is published.", ["A teaching instructor becomes unavailable", "A help instructor needs an emergency replacement", "Assign a valid replacement without changing master data", "The change is recorded in the audit history", "The published timetable remains explainable"], "Publishing marks the timetable as operational, but it does not pretend the month is frozen. A teaching or help-session instructor can be swapped when circumstances change. The replacement is audited, so the record remains visible and explainable."),
 ("DEMO", "From setup to a published timetable in one connected flow.", ["Open System Settings", "Review Master Data", "Choose a planning month", "Build and resolve Group Plans", "Generate, review, publish", "Inspect instructor, group and overall calendars"], "This is the demo path. We will follow the three doors in order, then generate and publish one planning period. The focus is on how the workflow removes manual coordination work while keeping the important decisions visible."),
]

def esc(s): return escape(str(s))
def color(hexv): return hexv.replace('#','').upper()
def tx(x,y,w,h,text,size=220000,bold=False,fill='FFFFFF',align='left'):
    paras=[]
    for line in text.split('\n'):
        # DrawingML font sizes are expressed in hundredths of a point.
        paras.append(f'<a:p><a:pPr algn="{align}"/><a:r><a:rPr lang="en-US" sz="{size//100}" b="{str(bold).lower()}"><a:solidFill><a:srgbClr val="{color(fill)}"/></a:solidFill></a:rPr><a:t>{esc(line)}</a:t></a:r></a:p>')
    return f'<p:sp><p:nvSpPr><p:cNvPr id="{id(text)+x+y}" name="text"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="{x}" y="{y}"/><a:ext cx="{w}" cy="{h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody><a:bodyPr wrap="square"/><a:lstStyle/>{''.join(paras)}</p:txBody></p:sp>'
def rect(x,y,w,h,fill,stroke=None,round=False,rot=0):
    geom='roundRect' if round else 'rect'; line=f'<a:ln w="18000"><a:solidFill><a:srgbClr val="{color(stroke or fill)}"/></a:solidFill></a:ln>'
    return f'<p:sp><p:nvSpPr><p:cNvPr id="{x+y+7}" name="shape"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm rot="{rot}"><a:off x="{x}" y="{y}"/><a:ext cx="{w}" cy="{h}"/></a:xfrm><a:prstGeom prst="{geom}"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="{color(fill)}"/></a:solidFill>{line}</p:spPr></p:sp>'

def ellipse(x,y,w,h,fill,stroke=None):
    line = f'<a:ln w="18000"><a:solidFill><a:srgbClr val="{color(stroke or fill)}"/></a:solidFill></a:ln>'
    return f'<p:sp><p:nvSpPr><p:cNvPr id="{x+y+19}" name="circle"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="{x}" y="{y}"/><a:ext cx="{w}" cy="{h}"/></a:xfrm><a:prstGeom prst="ellipse"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="{color(fill)}"/></a:solidFill>{line}</p:spPr></p:sp>'

def pic(x,y,w,h,name,rid):
    return f'<p:pic><p:nvPicPr><p:cNvPr id="{x+y+31}" name="{name}"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="{rid}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="{x}" y="{y}"/><a:ext cx="{w}" cy="{h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>'
def slide_xml(i,title,subtitle,items):
    bg='F4F7F3'; navy='102A2A'; green='1F7A5A'; orange='E8743B'; cream='FFF8ED'
    shapes=[rect(0,0,W,H,bg), rect(0,0,W,250000,green)]
    if i == 1:
        # A visual overload scene: scattered work items around an impossible central clock.
        shapes += [tx(650000,500000,4800000,650000,"Every month starts with the same manual scramble.",280000,True,navy), tx(700000,1450000,4500000,500000,"Groups to track",210000,True,green), tx(700000,1950000,4500000,500000,"Instructor availability to check",210000,True,navy), tx(700000,2450000,4500000,500000,"Teaching and help sessions to balance",210000,True,navy), tx(700000,2950000,4500000,500000,"Holidays and clashes to resolve",210000,True,navy), tx(700000,3450000,4500000,500000,"Hours of manual work every month",210000,True,orange)]
        notes=[("GROUPS",850000,1800000,2200000,800000,'E6F1EC',-7),("AVAILABILITY",8200000,1700000,2450000,800000,'FFF8ED',6),("TEACHING\nOR HELP?",850000,4400000,2300000,900000,'FFF8ED',5),("HOLIDAYS",8200000,4300000,2200000,800000,'E6F1EC',-6),("DOUBLE-\nBOOKING?",4300000,4550000,2000000,800000,'FCE4D7',3)]
        for label,x,y,w,h,fillc,rot in notes:
            shapes += [rect(x,y,w,h,fillc,'B8D6C7',True,rot),tx(x+160000,y+200000,w-320000,h-250000,label,165000,True,navy,'center')]
        shapes += [pic(6600000,1500000,5000000,3600000,'manual-overload','rId3'), tx(650000,6100000,10800000,220000,"Spreadsheets, messages, repeated checking, late corrections.",170000,False,'476260','center')]
    elif i == 2:
        shapes += [tx(650000,520000,10800000,650000,"Timetable Generator",360000,True,navy), tx(650000,1250000,10800000,450000,"A repeatable workflow for a fair, explainable monthly timetable.",190000,False,'476260')]
        for j,(label,body) in enumerate([("CAPTURE","Rules and reusable data"),("PLAN","Groups, topics, holidays"),("GENERATE","Valid, fair, within budget"),("PUBLISH","Reviewable and auditable")]):
            x=850000+j*2750000; shapes += [ellipse(x,2450000,520000,520000,green),tx(x+115000,2580000,300000,240000,str(j+1),180000,True,'FFFFFF','center'),tx(x-250000,3300000,1020000,350000,label,150000,True,navy,'center'),tx(x-350000,3800000,1220000,500000,body,130000,False,'476260','center')]
            if j<3: shapes.append(rect(x+650000,2650000,1600000,70000,'B8D6C7'))
    elif i in (3,4):
        shapes += [tx(650000,500000,10800000,600000,title,300000,True,navy), tx(650000,1180000,10800000,400000,subtitle,170000,False,'476260')]
        if i == 3:
            shapes += [pic(800000,1700000,10600000,3900000,'three-doors','rId3')]
            for j,(label,col) in enumerate([("SYSTEM SETTINGS",'1F7A5A'),("MASTER DATA",'E8743B'),("TIMETABLE GENERATION",'1F7A5A')]):
                x=1050000+j*3550000; shapes += [tx(x,5550000,2850000,350000,label,155000,True,col,'center')]
            shapes += [tx(650000,6100000,10800000,220000,"Choose a door. Open it. Follow the workflow.",170000,True,navy,'center')]
        else:
            # Door 2 open: the panel is swung aside and the four data areas appear behind it.
            shapes += [pic(650000,1750000,5500000,3900000,'three-doors-open','rId3')]
            for j,(label,body) in enumerate([("TOPICS","Main Topic\nSub Topics"),("INSTRUCTORS","Roles · skills\navailability"),("GROUPS","Start month\npreferred days"),("HOLIDAYS","Categories\ndates · recurrence")]):
                x=6650000+(j%2)*2550000; y=2050000+(j//2)*1750000; shapes += [rect(x,y,2250000,1300000,'FFFFFF','B8D6C7',True),tx(x+160000,y+220000,1930000,300000,label,165000,True,navy),tx(x+160000,y+650000,1930000,350000,body,135000,False,'476260')]
            shapes += [tx(6650000,5650000,4900000,400000,"Zoom in: what each building block contains.",170000,True,green)]
    else:
        shapes += [tx(650000,500000,10800000,650000,title,300000,True,navy), tx(650000,1180000,10800000,400000,subtitle,170000,False,'476260')]
        if i >= 5:
            # Use a visual sequence rather than a grid of generic cards.
            cols = 2 if len(items) > 4 else 1
            for j, item in enumerate(items):
                x = 900000 + (j % cols) * 5550000
                y = 2050000 + (j // cols) * 1150000
                shapes += [ellipse(x,y,480000,480000,orange if j % 2 else green), tx(x+125000,y+105000,230000,230000,str(j+1),150000,True,'FFFFFF','center'), tx(x+700000,y-30000,4300000,480000,item,170000,True,navy)]
                if j < len(items)-cols: shapes.append(rect(x+240000,y+650000,4300000,45000,'B8D6C7'))
    if i in (1,2,3,4) or i >= 5:
        n=0
    else:
        n=len(items); cols=2 if n>3 else 1; gap=260000; left=650000; top=1900000; cardw=(W-left*2-gap)//cols; cardh=950000 if n<=3 else 1050000
    for j,item in enumerate(items if i not in (1,2,3,4) and i < 5 else []):
        c=j%cols; r=j//cols; x=left+c*(cardw+gap); y=top+r*(cardh+gap)
        fill=cream if j%2==0 else 'E6F1EC'; shapes.append(rect(x,y,cardw,cardh,fill,'B8D6C7',True))
        shapes.append(tx(x+180000,y+160000,cardw-360000,cardh-300000,item,170000,True,navy))
    shapes.append(rect(650000,H-620000,10800000,180000,'D7E9E0'))
    shapes.append(tx(700000,H-585000,10700000,120000,f"{i:02d}  /  09",105000,True,green))
    return f'<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name="1"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>{"".join(shapes)}</p:spTree>'

def notes_xml(script):
    return f'''<p:notes xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/><p:sp><p:nvSpPr><p:cNvPr id="2" name="Notes Placeholder"/><p:cNvSpPr/><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:t>{esc(script)}</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:notes>'''

def write(path, content): path.parent.mkdir(parents=True,exist_ok=True); path.write_text(content,encoding='utf-8')

write(TMP/'[Content_Types].xml','''<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/><Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/><Override PartName="/ppt/notesMasters/notesMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.notesMaster+xml"/>'''+''.join(f'<Override PartName="/ppt/slides/slide{i}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/><Override PartName="/ppt/notesSlides/notesSlide{i}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml"/>' for i in range(1,10))+'''</Types>''')
write(TMP/'_rels/.rels','''<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/></Relationships>''')
write(TMP/'ppt/presentation.xml', '<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>'+''.join(f'<p:sldId id="{255+i}" r:id="rId{i+2}"/>' for i in range(1,10))+'</p:sldIdLst><p:sldSz cx="12192000" cy="6858000" type="screen16x9"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>')
write(TMP/'ppt/_rels/presentation.xml.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>'+''.join(f'<Relationship Id="rId{i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide{i}.xml"/>' for i in range(1,10))+'</Relationships>')
write(TMP/'ppt/slideMasters/slideMaster1.xml','''<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld><p:sldLayoutIdLst><p:sldLayoutId id="1" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles/></p:sldMaster>''')
write(TMP/'ppt/slideMasters/_rels/slideMaster1.xml.rels','''<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/></Relationships>''')
write(TMP/'ppt/slideLayouts/slideLayout1.xml','''<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank"><p:cSld name="Blank"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld></p:sldLayout>''')
write(TMP/'ppt/slideLayouts/_rels/slideLayout1.xml.rels','''<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/></Relationships>''')
write(TMP/'ppt/theme/theme1.xml','''<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Timetable"><a:themeElements><a:clrScheme name="Custom"><a:dk1><a:srgbClr val="102A2A"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="476260"/></a:dk2><a:lt2><a:srgbClr val="F4F7F3"/></a:lt2><a:accent1><a:srgbClr val="1F7A5A"/></a:accent1><a:accent2><a:srgbClr val="E8743B"/></a:accent2><a:accent3><a:srgbClr val="E6F1EC"/></a:accent3><a:accent4><a:srgbClr val="FFF8ED"/></a:accent4><a:accent5><a:srgbClr val="B8D6C7"/></a:accent5><a:accent6><a:srgbClr val="D7E9E0"/></a:accent6><a:hlink><a:srgbClr val="1F7A5A"/></a:hlink><a:folHlink><a:srgbClr val="E8743B"/></a:folHlink></a:clrScheme><a:fontScheme name="Aptos"><a:majorFont><a:latin typeface="Aptos Display"/></a:majorFont><a:minorFont><a:latin typeface="Aptos"/></a:minorFont></a:fontScheme><a:fmtScheme name="Simple"><a:fillStyleLst/><a:lnStyleLst/><a:effectStyleLst/><a:bgFillStyleLst/></a:fmtScheme></a:themeElements></a:theme>''')
write(TMP/'ppt/notesMasters/notesMaster1.xml','''<p:notesMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld><p:hf/><p:notesStyle/></p:notesMaster>''')
write(TMP/'ppt/notesMasters/_rels/notesMaster1.xml.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>')

for i,(title,subtitle,items,script) in enumerate(slides,1):
    write(TMP/f'ppt/slides/slide{i}.xml', f'<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree>{slide_xml(i,title,subtitle,items)[len("<p:spTree>"):-len("</p:spTree>")]}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr><p:transition spd="med"><p:fade/></p:transition></p:sld>')
    image_rel = '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/manual-overload.png"/>' if i == 1 else ('<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/three-doors.png"/>' if i in (3,4) else '')
    write(TMP/f'ppt/slides/_rels/slide{i}.xml.rels',f'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesSlide" Target="../notesSlides/notesSlide{i}.xml"/>{image_rel}</Relationships>')
    write(TMP/f'ppt/notesSlides/notesSlide{i}.xml',notes_xml('VOICEOVER / ANIMATION CUE\n'+script+'\nVisual cue: reveal the cards one at a time; use the fade transition between slides.'))
    write(TMP/f'ppt/notesSlides/_rels/notesSlide{i}.xml.rels',f'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesMaster" Target="../notesMasters/notesMaster1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="../slides/slide{i}.xml"/></Relationships>')

write(TMP/'docProps/core.xml','''<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties"><dc:title xmlns:dc="http://purl.org/dc/elements/1.1/">Timetable Generator Presentation</dc:title><dc:creator xmlns:dc="http://purl.org/dc/elements/1.1/">OpenAI</dc:creator></cp:coreProperties>''')
write(TMP/'docProps/app.xml','<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>PowerPoint</Application></Properties>')
OUT.parent.mkdir(exist_ok=True)
shutil.copy2(OUT.parent / 'manual-overload.png', TMP / 'ppt/media/manual-overload.png')
shutil.copy2(OUT.parent / 'three-doors.png', TMP / 'ppt/media/three-doors.png')
with ZipFile(OUT,'w',ZIP_DEFLATED) as z:
    for p in TMP.rglob('*'):
        if p.is_file(): z.write(p,p.relative_to(TMP).as_posix())
print(OUT)
