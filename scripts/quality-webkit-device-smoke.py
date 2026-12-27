"""Quality-only Playwright WebKit 1.62.0 local synthetic viewport smoke.
Not native Safari or physical iOS/iPadOS. No network beyond loopback after official install.
"""
import argparse, json, pathlib, threading, http.server, functools, time, re, hashlib
from urllib.parse import urlsplit
from importlib.metadata import version
from playwright.sync_api import sync_playwright, expect
assert version("playwright") == "1.62.0"
parser=argparse.ArgumentParser()
parser.add_argument("dist")
parser.add_argument("out")
args=parser.parse_args()
root=pathlib.Path(args.dist).resolve(strict=True)
assets=[{'path': 'public/images/antique-editions-v2/zh-front.webp', 'sha256': '156bb6a74b036800178fe9e083c7f57cba7742bffd3737b5010ce6c300ceed92', 'bytes': 266844, 'width': 720, 'height': 960, 'gitBlob': '3b25aa5bd270a7c4bf68968fb0398674854d3bde'}, {'path': 'public/images/antique-editions-v2/zh-back.webp', 'sha256': '0d3eb2a79b4eadd76c11cb0a095e26fd32ce999e8263a0edaaa52f30626a0e09', 'bytes': 252376, 'width': 720, 'height': 960, 'gitBlob': 'c86fd95b86eb75ec69ea408f39c415e39d9afc25'}, {'path': 'public/images/antique-editions-v2/zh-spine.webp', 'sha256': 'decefe16d05d7e2fc3c3024c9e0ca9b88694df8a4691d793a684c7f118beb1a5', 'bytes': 6468, 'width': 280, 'height': 153, 'gitBlob': 'fd054abaffa9f84811eb1958c16ffbf3b9ea0374'}, {'path': 'public/images/antique-editions-v2/zh-thumb.webp', 'sha256': '201b720df4deaf0eee047a90277d7ed56cac23f5ccd283981c01647077c93af9', 'bytes': 27402, 'width': 240, 'height': 320, 'gitBlob': '67bb0aa1b1a0280165f3f3b4b1b20ecde587e01f'}, {'path': 'public/images/antique-editions-v2/en-front.webp', 'sha256': '132cbaaa70416f99446dc7ef8f0a5710617df99d467d21546c7bcc0329581fbb', 'bytes': 318606, 'width': 720, 'height': 960, 'gitBlob': 'dfad476a831bdd910e91a1c2218a46801d4cdc50'}, {'path': 'public/images/antique-editions-v2/en-back.webp', 'sha256': 'e992553ab65d7fab456c82c408515432ac6aabf72363b0bad2887fb113617335', 'bytes': 270284, 'width': 720, 'height': 960, 'gitBlob': '3299ed5b1ba1a985ddd51198948c1e85a9817087'}, {'path': 'public/images/antique-editions-v2/en-spine.webp', 'sha256': '1a50e49d00dcb0b4db1193294558c73387ac2740b89b8be72e4e109b84693947', 'bytes': 10214, 'width': 280, 'height': 153, 'gitBlob': 'ba86b5940f3af9515d78779b62b9e756d6da39f9'}, {'path': 'public/images/antique-editions-v2/en-thumb.webp', 'sha256': 'a54d68c029ba2c1a5da1058674fd25f2459670b1897cf45fe0a1d1b002add753', 'bytes': 28378, 'width': 240, 'height': 320, 'gitBlob': '16ca2709f217591f5055f3dadd2dc318eed5cd2d'}, {'path': 'public/images/antique-editions-v2/au-front.webp', 'sha256': 'c84db145b8e7cd14c1fcf559fdf77b3bf24c55b0f58ad1cc2721b63d2870beaf', 'bytes': 379902, 'width': 720, 'height': 960, 'gitBlob': '2a2adc054a7951dbb2d795c245a292dc8fbe0a2d'}, {'path': 'public/images/antique-editions-v2/au-back.webp', 'sha256': '3ee1abc0750b826189a4af64f046fdb71e1bc30a0ef4e5c2b183795ec6a5d7da', 'bytes': 292608, 'width': 720, 'height': 960, 'gitBlob': '2ead60785ecc762a3addee6fea79343fc37a40e8'}, {'path': 'public/images/antique-editions-v2/au-spine.webp', 'sha256': 'f5d801c7968ac0ae18090ace41453b26d0ee56fdb52176507a53e072ac9b916d', 'bytes': 9086, 'width': 280, 'height': 153, 'gitBlob': '50f7ee3845a8856684d4690a68b5ee41fb83bd8b'}, {'path': 'public/images/antique-editions-v2/au-thumb.webp', 'sha256': '8dc7507b3c0bed8ddfd44c269359d59d130988916fef94c7060fe828feaca09d', 'bytes': 29676, 'width': 240, 'height': 320, 'gitBlob': 'bbe19edce9c4b27356af16ad30700d34f13d6e35'}, {'path': 'public/images/antique-editions-v2/ja-front.webp', 'sha256': 'a6c9a3103c6d3a3beb62de1d8b7e9733fe1d2813e318b35bb15905cb94c6827c', 'bytes': 244586, 'width': 720, 'height': 960, 'gitBlob': '1ab9b83408aeef4bfb0797e85165372fff399521'}, {'path': 'public/images/antique-editions-v2/ja-back.webp', 'sha256': '19b1be662159e89253ed8b8f662561b7f5b6ae28b9dff62b23ffd050d83477f3', 'bytes': 200766, 'width': 720, 'height': 960, 'gitBlob': '44b9d96d7173b9ca5ef9cc92159f8826fbaf9e03'}, {'path': 'public/images/antique-editions-v2/ja-spine.webp', 'sha256': 'c48e4de343fca33cdc40ecbb1563685f1104af3e105dda34a27c65a679935d23', 'bytes': 5976, 'width': 280, 'height': 153, 'gitBlob': '05c2244f181a8a726c7bec19e2d03537d76d724c'}, {'path': 'public/images/antique-editions-v2/ja-thumb.webp', 'sha256': '5e0d65c677deb56db02169c2c57db572e08d1ca95bf97bb4c105e053d39f5ff5', 'bytes': 23902, 'width': 240, 'height': 320, 'gitBlob': 'd3cfe4eccceb269b8d2507ed120de35148fa1b45'}, {'path': 'public/images/antique-editions-v2/ko-front.webp', 'sha256': '35e09695968b1fc90ae38c846a032a876d1627542767f4b24d0b117aec78250c', 'bytes': 311858, 'width': 720, 'height': 960, 'gitBlob': 'fd7c7076610c77922fe3c9d564549c356a7bfe69'}, {'path': 'public/images/antique-editions-v2/ko-back.webp', 'sha256': 'bbddfeb807657f338c055d7da55098a6fd102ca6618fe092ff5087a0a28fb151', 'bytes': 280510, 'width': 720, 'height': 960, 'gitBlob': 'e65716d44115cd6b303d731cf16576279fc083b3'}, {'path': 'public/images/antique-editions-v2/ko-spine.webp', 'sha256': 'b1d9244d400dcfcd11cf8f6739777df21cd07b097f2813de3b8d3a4db302f9d3', 'bytes': 9462, 'width': 280, 'height': 153, 'gitBlob': 'c823c9bb8cc8148b6929df8b18df26bf8d6ffdf9'}, {'path': 'public/images/antique-editions-v2/ko-thumb.webp', 'sha256': '680b139e2a6e69d8ea089050d1d893d412d47e30615d8baf902412eb3b044fae', 'bytes': 29830, 'width': 240, 'height': 320, 'gitBlob': '251c6cfde806f114f243d9c2b64eb79a9c271008'}, {'path': 'public/images/antique-editions-v2/th-front.webp', 'sha256': 'e33c0dd4d406198204a66dcc4cbe0b2f1fb1cdbd1fe4a6a7ff24d36a25a81436', 'bytes': 222538, 'width': 720, 'height': 960, 'gitBlob': 'b4c5917148ca5f2df12fe58750231b799de21ddd'}, {'path': 'public/images/antique-editions-v2/th-back.webp', 'sha256': '12dd7316db0ad4d5a17fe714b7a6187e471cb3b57caf9068673965b4bb438956', 'bytes': 230704, 'width': 720, 'height': 960, 'gitBlob': '7b12d4cbcabdc64b1c43f6c195cfbe78a4ca3f1d'}, {'path': 'public/images/antique-editions-v2/th-spine.webp', 'sha256': '9afd0eccfac083df711bf5a54b02a4358a0a690495b88296f0976677e2f298e2', 'bytes': 6864, 'width': 280, 'height': 153, 'gitBlob': '9862189e1cfe75d8bf0cb8b9792bcc7de973f264'}, {'path': 'public/images/antique-editions-v2/th-thumb.webp', 'sha256': '647e140f4b80d0dce2a02fa568f6700ed62ea661696cb880664cd7f05a9da9f5', 'bytes': 20914, 'width': 240, 'height': 320, 'gitBlob': '0a48d2092147dc09cdd10b8f2f7e15a2ff41ddad'}, {'path': 'public/images/antique-editions-v2/de-front.webp', 'sha256': '944136803a311b13104f207ee524b7ebc9fc5023927ffc10b59e0317bdfea7c1', 'bytes': 274362, 'width': 720, 'height': 960, 'gitBlob': 'e532b5721ea86fb5b18b3f75eb5d0548fea77ed9'}, {'path': 'public/images/antique-editions-v2/de-back.webp', 'sha256': '21ad46573f05e6aaa4f833d71f17795e26a6a8de398a0c374c2856119e1d691c', 'bytes': 257798, 'width': 720, 'height': 960, 'gitBlob': 'fa0adbdbb10a0a0ee15df7634c47b3fbf93d765b'}, {'path': 'public/images/antique-editions-v2/de-spine.webp', 'sha256': 'f2ea938f5b115640d3300e5014839d3aa5bf3b12b44d336dfbc91b6df2170fe9', 'bytes': 7878, 'width': 280, 'height': 153, 'gitBlob': '9291f8923c9e8b3325210e2a69e48b12459a4946'}, {'path': 'public/images/antique-editions-v2/de-thumb.webp', 'sha256': 'e093d9fd0c560efd032f04ccae4ad33630c4c1e7c9aaf35d81c50c0bfe16f298', 'bytes': 22258, 'width': 240, 'height': 320, 'gitBlob': '8a4df9530dd9557e11b817ca5437062f250a5338'}, {'path': 'public/images/antique-editions-v2/fr-front.webp', 'sha256': '091fdd03023f5e3e5789e42bf6a8e98aaab39965e0d515788c19b3b45285dbec', 'bytes': 323846, 'width': 720, 'height': 960, 'gitBlob': '084d08ac26d6c37e7897318bd3513cd4f1ee98cc'}, {'path': 'public/images/antique-editions-v2/fr-back.webp', 'sha256': '2508b6c1da47b9e41a08e38c65a58776473e142b093abd3e1e36aa3015434693', 'bytes': 268826, 'width': 720, 'height': 960, 'gitBlob': '03419d2d126a880c916e703eddef72334e57526e'}, {'path': 'public/images/antique-editions-v2/fr-spine.webp', 'sha256': '9fb056de23ed169a652e96237a6fcf03a7f9f3295dd657475d4be0e543cd8be2', 'bytes': 9186, 'width': 280, 'height': 153, 'gitBlob': '2ffde26a51bb5ac9cbd7387d807460810fb901a3'}, {'path': 'public/images/antique-editions-v2/fr-thumb.webp', 'sha256': 'c9aa89af3b3e62afebaf66e1cfd1b20b1822864a197713b0d306a5f72d8ba84b', 'bytes': 28428, 'width': 240, 'height': 320, 'gitBlob': '3daa02ba6be8030a2baa00991ee1e6e6daaff72b'}, {'path': 'public/images/antique-editions-v2/archive-background.webp', 'sha256': '9fb39935db7fcd06d4eddbf64490e13c7dd22327404c29f6008009f894d8779d', 'bytes': 114748, 'width': 1279, 'height': 720, 'gitBlob': '5d08e87f7c98a65cc7949f6e9ccf241aa39980a2'}]
assert len(assets)==33
for a in assets:
    b=(root/a["path"].removeprefix("public/")).read_bytes();assert len(b)==a["bytes"] and hashlib.sha256(b).hexdigest()==a["sha256"],a["path"]
out=pathlib.Path(args.out).resolve()
out.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f"http://127.0.0.1:{server.server_address[1]}/"
devices=[
 ("webkit-iphone-375x667",375,667,"zh"),
 ("webkit-iphone-390x844",390,844,"en-AU"),
 ("webkit-ipad-768x1024",768,1024,"ja"),
 ("webkit-ipad-1024x768",1024,768,"de"),
]
langs=["zh","en","en-AU","ja","ko","th","de","fr"]
results=[]
def fit(page,label,w=None):
    a=page.evaluate("({w:innerWidth,h:innerHeight,doc:document.documentElement.scrollWidth,body:document.body.scrollWidth,t:navigator.maxTouchPoints})")
    if w is not None: assert a["w"]==w,(label,a,w)
    assert a["doc"]<=a["w"]+1 and a["body"]<=a["w"]+1,(label,a)
    # maxTouchPoints is diagnostic only on Linux WebKit. Actual trusted touch
    # events on the real selected control are asserted separately, never inferred.
    return a
def tap(page,tid):
    el=page.get_by_test_id(tid)
    expect(el).to_be_visible(timeout=15000)
    expect(el).to_be_enabled(timeout=10000)
    el.tap(timeout=10000)
def measure(page,tid,r):
    el=page.get_by_test_id(tid)
    expect(el).to_be_visible()
    box=el.bounding_box()
    name=el.get_attribute("aria-label") or (el.text_content() or "").strip() or el.get_attribute("title")
    assert box and name and box["width"]>=24 and box["height"]>=24,(tid,box,name)
    r["controls"].append({"id":tid,"width":box["width"],"height":box["height"],"name":name})
def prove_actual_touch(page,lang):
    selector=f'[data-testid="shelf-book-{lang}"]'
    page.evaluate("""selector=>{window.__actualTouch=[];const e=document.querySelector(selector);for(const type of ['touchstart','touchend','pointerdown','pointerup','click'])e.addEventListener(type,x=>window.__actualTouch.push({type,trusted:x.isTrusted,pointerType:x.pointerType??null,detail:x.detail??null,touches:x.touches?.length??null}),true)}""",selector)
    tap(page,"shelf-book-"+lang)
    expect(page.get_by_test_id("shelf-book-"+lang)).to_have_attribute("aria-pressed","true")
    events=page.evaluate("window.__actualTouch")
    caps=page.evaluate("({maxTouchPoints:navigator.maxTouchPoints,coarse:matchMedia('(pointer:coarse)').matches,hasTouchStart:'ontouchstart' in window})")
    proof={"lang":lang,"capabilities":caps,"events":events}
    print("WEBKIT_ACTUAL_TOUCH_TRACE "+json.dumps(proof,ensure_ascii=False),flush=True)
    assert any(e["trusted"] and e["type"]=="touchstart" for e in events),("missing trusted touchstart",proof)
    assert any(e["trusted"] and e["type"]=="touchend" for e in events),("missing trusted touchend",proof)
    assert any(e["trusted"] and e["type"]=="pointerdown" and e["pointerType"]=="touch" for e in events),("missing trusted touch pointerdown",proof)
    assert any(e["trusted"] and e["type"]=="pointerup" and e["pointerType"]=="touch" for e in events),("missing trusted touch pointerup",proof)
    return proof
art_base="/images/antique-editions-v2/"
def expected_art(lang,face):return art_base+("au" if lang=="en-AU" else lang)+"-"+face+".webp"
def assert_art(page,lang,face,selector):
    row=page.locator(selector).evaluate("(i)=>({src:i.currentSrc||i.src,w:i.naturalWidth,h:i.naturalHeight,complete:i.complete})")
    path=expected_art(lang,face);meta=next(a for a in assets if a["path"]=="public"+path)
    assert row["complete"] and urlsplit(row["src"]).path==path and (row["w"],row["h"])==(meta["width"],meta["height"]),(path,row)
    return row
def select(page,lang):
    card=page.get_by_test_id("shelf-book-"+lang)
    title=card.locator(".mt-card-label strong").inner_text()
    tap(page,"shelf-book-"+lang)
    expect(card).to_have_attribute("aria-pressed","true")
    expect(page.locator(".mt-feature h2")).to_have_text(title)
    assert page.locator(".mt-shelf-card[aria-pressed=true]").count()==1
    page.wait_for_timeout(360)
    expect(page.get_by_test_id("library-intro")).to_be_visible()
    expect(page.get_by_test_id("book-cover")).to_have_count(0)
    page.wait_for_function("Array.from(document.querySelectorAll('.mt-tome-front img,.mt-tome-back img,.mt-tome-spine img')).length===3 && Array.from(document.querySelectorAll('.mt-tome-front img,.mt-tome-back img,.mt-tome-spine img')).every(i=>i.complete&&i.naturalWidth>0)")
    for face in ["front","back","spine"]:assert_art(page,lang,face,".mt-tome-"+face+" img")
    return title
def native_hero_key(page,lang,key):
    title=select(page,lang)
    hero=page.get_by_test_id("hero-tome-btn")
    expect(hero).to_be_visible()
    hero.evaluate("""e=>{window.__heroNativeClick=[];e.addEventListener('click',x=>window.__heroNativeClick.push({detail:x.detail,trusted:x.isTrusted}),true)}""")
    hero.focus()
    page.keyboard.press(key)
    expect(page.get_by_test_id("book-cover")).to_be_visible(timeout=15000)
    expect(page.locator(".bk-exlibris-vol")).to_have_text(title)
    click=page.evaluate("window.__heroNativeClick")
    assert click==[{"detail":0,"trusted":True}],(key,click)
    tap(page,"btn-back-shelf")
    expect(page.get_by_test_id("library-intro")).to_be_visible()
    return {"lang":lang,"key":key,"click":click,"openedTitle":title}
try:
    with sync_playwright() as p:
        browser=p.webkit.launch(headless=True)
        print("WEBKIT_ENGINE "+browser.version,flush=True)
        for name,w,h,lang in devices:
            r={"device":name,"cssViewport":[w,h],"checks":[],"controls":[],"selected":[],"errors":[],"consoleErrors":[],"blockedExternal":[]}
            results.append(r)
            context=browser.new_context(viewport={"width":w,"height":h},screen={"width":w,"height":h},device_scale_factor=1,is_mobile=True,has_touch=True,reduced_motion="no-preference",service_workers="block")
            def route_request(route):
                url=route.request.url
                if url.startswith(base) or url.startswith(("data:","blob:","about:")):route.continue_()
                else:r["blockedExternal"].append(url);route.abort()
            context.route("**/*",route_request)
            page=context.new_page()
            art_requests=[]
            page.on("request",lambda req:art_requests.append(urlsplit(req.url).path) if art_base in req.url else None)
            page.on("pageerror",lambda e:r["errors"].append(str(e)))
            page.on("console",lambda msg:r["consoleErrors"].append({"text":msg.text,"url":msg.location.get("url","")}) if msg.type=="error" else None)
            try:
                page.goto(base,wait_until="domcontentloaded",timeout=30000)
                expect(page.get_by_test_id("library-intro")).to_be_visible(timeout=20000)
                expect(page.get_by_test_id("hero-tome-btn")).to_be_visible()
                fit(page,"home",w)
                page.wait_for_function("Array.from(document.querySelectorAll('.mt-shelf-card img')).length===8 && Array.from(document.querySelectorAll('.mt-shelf-card img')).every(i=>i.complete&&i.naturalWidth>0)")
                assert page.locator(".mt-shelf-card").count()==8
                assert len(set(page.locator(".mt-shelf-card img").evaluate_all("imgs=>imgs.map(i=>i.currentSrc||i.src)")))==8
                cold_lang=page.locator(".mt-shelf-card[aria-pressed=true]").get_attribute("data-testid").removeprefix("shelf-book-")
                page.wait_for_function("Array.from(document.querySelectorAll('.mt-tome-front img,.mt-tome-back img,.mt-tome-spine img')).every(i=>i.complete&&i.naturalWidth>0)")
                for face in ["front","back","spine"]:assert_art(page,cold_lang,face,".mt-tome-"+face+" img")
                for l in langs:assert_art(page,l,"thumb",f'[data-testid="shelf-book-{l}"] img')
                page.wait_for_function("performance.getEntriesByType('resource').some(e=>e.name.includes('/archive-background.webp'))")
                page.wait_for_timeout(350)
                expected={art_base+"archive-background.webp",*[expected_art(l,"thumb") for l in langs],*[expected_art(cold_lang,f) for f in ["front","back","spine"]]}
                assert set(art_requests)==expected,(art_requests,expected)
                r["coldArtwork"]={"observed":sorted(set(art_requests)),"expected":sorted(expected)}
                assert page.locator(".mt-showcase button:visible").count()==1
                assert "archive-background.webp" in page.locator(".mt-showcase").evaluate("(e)=>getComputedStyle(e).backgroundImage")
                assert page.locator(".mt-antique-plinth").count()==1
                page.screenshot(path=str(out/(name+"-home.png")))
                for tid in ["btn-take-book","btn-toggle-portal3d","btn-toggle-ambiance","btn-toggle-foley"]:
                    measure(page,tid,r)
                if page.get_by_test_id("btn-toggle-foley").get_attribute("aria-pressed")=="true":tap(page,"btn-toggle-foley")
                r["nativeTouchEvidence"]=prove_actual_touch(page,"en")
                for l in langs:
                    measure(page,"shelf-book-"+l,r)
                    r["selected"].append({"lang":l,"title":select(page,l)})
                r["checks"].append("8 unique decoded covers, 8 real touch single selections without opening")
                select(page,lang)
                r["compatibility"]=[] 
                for tid in ["shelf-book-"+lang,"hero-tome-btn"]:
                    target=page.get_by_test_id(tid)
                    target.evaluate("""e=>{window.__compatTouch=[];for(const t of ['pointerdown','pointerup','dblclick','click'])e.addEventListener(t,x=>window.__compatTouch.push({type:x.type,trusted:x.isTrusted,pointerType:x.pointerType??null,detail:x.detail}),true)}""")
                    tap(page,tid)
                    target.evaluate("(e)=>e.dispatchEvent(new MouseEvent('dblclick',{bubbles:true,cancelable:true,detail:2,button:0}))")
                    page.wait_for_timeout(390)
                    ev=page.evaluate("window.__compatTouch")
                    assert any(x["type"]=="pointerup" and x["trusted"] and x["pointerType"]=="touch" for x in ev),ev
                    assert any(x["type"]=="dblclick" and not x["trusted"] and x["detail"]==2 for x in ev),ev
                    expect(page.get_by_test_id("library-intro")).to_be_visible()
                    expect(page.get_by_test_id("book-cover")).to_have_count(0)
                    r["compatibility"].append({"tid":tid,"events":ev})
                page.set_viewport_size({"width":h,"height":w})
                fit(page,"rotated home",h)
                expect(page.get_by_test_id("shelf-book-"+lang)).to_have_attribute("aria-pressed","true")
                page.set_viewport_size({"width":w,"height":h});fit(page,"restored home",w)
                r["checks"].append("viewport orientation preserves selected book")
                page.emulate_media(reduced_motion="reduce")
                expect(page.get_by_test_id("fallback-tome-btn")).to_be_visible()
                assert page.locator(".mt-tome-model").evaluate("(e)=>getComputedStyle(e).transform")=="none"
                fit(page,"flat")
                r["checks"].append("actual reduced-motion flat fallback")
                tap(page,"btn-take-book")
                expect(page.get_by_test_id("book-cover")).to_be_visible(timeout=20000)
                measure(page,"btn-back-shelf",r);measure(page,"btn-open-book",r);fit(page,"cover")
                page.wait_for_function("document.querySelector('.bk-tome-cover-front img')?.complete && document.querySelector('.bk-tome-cover-front img')?.naturalWidth>0")
                r["openedArt"]=assert_art(page,lang,"front",".bk-tome-cover-front img")
                page.screenshot(path=str(out/(name+"-second-cover.png")))
                hinge=page.evaluate("""()=>{const h=document.querySelector('.bk-tome-cover'),f=document.querySelector('.bk-tome-cover-front'),b=document.querySelector('.bk-tome-cover-inside');if(!h||!f||!b)return {missing:true};const hs=getComputedStyle(h),fs=getComputedStyle(f),bs=getComputedStyle(b),fm=new DOMMatrixReadOnly(fs.transform==='none'?undefined:fs.transform),bm=new DOMMatrixReadOnly(bs.transform==='none'?undefined:bs.transform);return {preserve:hs.transformStyle,overflow:hs.overflow,frontBackface:fs.backfaceVisibility,insideBackface:bs.backfaceVisibility,frontM33:fm.m33,insideM33:bm.m33,frontImages:f.querySelectorAll('img').length,insideImages:b.querySelectorAll('img').length,insideHidden:b.getAttribute('aria-hidden'),insideBackground:bs.backgroundImage}}""")
                assert not hinge.get("missing"),"known pre-patch mirror hinge defect"
                assert hinge["preserve"]=="preserve-3d" and hinge["overflow"]=="visible" and hinge["frontBackface"]=="hidden" and hinge["insideBackface"]=="hidden" and hinge["frontM33"]>0.9 and hinge["insideM33"]<-.9 and hinge["frontImages"]==1 and hinge["insideImages"]==0 and hinge["insideHidden"]=="true" and "gradient" in hinge["insideBackground"],hinge
                r["hingeClosed"]=hinge
                # Keep reduced motion active; actual cover open should immediately
                # navigate, not render a mirrored turning artwork face.
                page.evaluate("""()=>{window.__hingeFrames=[];const t=performance.now();function sample(){const h=document.querySelector('.bk-tome-cover');if(h){const s=getComputedStyle(h);window.__hingeFrames.push({opening:h.classList.contains('is-opening'),transform:s.transform,ms:performance.now()-t})}if(h&&performance.now()-t<1800)requestAnimationFrame(sample)}requestAnimationFrame(sample)}""")
                trial=page.get_by_test_id("tab-trial")
                if trial.is_visible() and trial.get_attribute("aria-selected")!="true":tap(page,"tab-trial")
                tap(page,"btn-open-book")
                page.wait_for_function("!!document.querySelector('[data-testid=toc-spread],[data-testid=lesson-spread]')",timeout=20000)
                r["reducedHingeFrames"]=page.evaluate("window.__hingeFrames")
                assert not any(f["opening"] and f["transform"]!="none" for f in r["reducedHingeFrames"]),r["reducedHingeFrames"]
                r["checks"].append("second cover distinct neutral inside; reduced-motion open never rotates artwork")
                if page.get_by_test_id("toc-spread").is_visible():tap(page,"btn-continue-learning")
                expect(page.get_by_test_id("lesson-spread")).to_be_visible(timeout=20000)
                lesson_id=page.get_by_test_id("lesson-spread").get_attribute("data-lesson-id")
                assert lesson_id
                r["lessonId"]=lesson_id
                fit(page,"lesson")
                measure(page,"btn-back-toc",r)
                if page.get_by_test_id("mobile-tab-practice").is_visible():
                    for tid in ["mobile-tab-study","mobile-tab-practice"]:measure(page,tid,r)
                    tap(page,"mobile-tab-practice");expect(page.get_by_test_id("mobile-tab-practice")).to_have_attribute("aria-selected","true");fit(page,"practice")
                    tap(page,"mobile-tab-study");expect(page.get_by_test_id("mobile-tab-study")).to_have_attribute("aria-selected","true")
                page.set_viewport_size({"width":h,"height":w});fit(page,"rotated lesson",h)
                assert page.get_by_test_id("lesson-spread").get_attribute("data-lesson-id")==lesson_id
                page.set_viewport_size({"width":w,"height":h});fit(page,"restored lesson",w)
                assert page.get_by_test_id("lesson-spread").get_attribute("data-lesson-id")==lesson_id
                r["checks"].append("real guest Open, lesson, touch panel navigation, orientation same lesson")
                tap(page,"btn-back-toc");expect(page.get_by_test_id("toc-spread")).to_be_visible();fit(page,"toc")
                measure(page,"btn-close-book",r);tap(page,"btn-close-book")
                expect(page.get_by_test_id("library-intro")).to_be_visible();fit(page,"return shelf")
                r["checks"].append("real return to TOC and shelf")
                # Actual WebKit-native keyboard events on the dimensional hero,
                # independent selected shelf states; touch flow above retained.
                page.emulate_media(reduced_motion="no-preference")
                expect(page.get_by_test_id("hero-tome-btn")).to_be_visible()
                r["heroNativeKeys"]=[native_hero_key(page,"fr","Enter"),native_hero_key(page,"ko","Space")]
                r["checks"].append("WebKit real native hero Enter and Space each produce one trusted detail=0 click")
                fit(page,"return after keys")
                assert not r["errors"],r["errors"]
                # Browser's intentional resource route blocks may be logged as WebKit
                # load errors. Only explicit resource failure messages referring to
                # blocked external URL are advisory; JS console.error fails.
                unexpected=[e for e in r["consoleErrors"] if not ("Failed to load resource" in e["text"] and e["url"] in r["blockedExternal"])]
                assert not unexpected,unexpected
                assert all(re.match(r"https://(?:fonts\.(?:googleapis|gstatic)\.com|cdn\.jsdelivr\.net)/",x) for x in r["blockedExternal"]),r["blockedExternal"]
                r["done"]=True
                print("WEBKIT_PROFILE_PASS "+json.dumps({"device":name,"checks":len(r["checks"]),"selected":len(r["selected"]),"lesson":lesson_id,"heroNativeKeys":r["heroNativeKeys"],"minWidth":min(x["width"] for x in r["controls"]),"minHeight":min(x["height"] for x in r["controls"]),"touchAdvisories44":[x for x in r["controls"] if x["width"]<44 or x["height"]<44]},ensure_ascii=False),flush=True)
            except Exception:
                print('WEBKIT_PROFILE_FAIL '+json.dumps(r,ensure_ascii=False),flush=True)
                try:page.screenshot(path=str(out/(name+"-failure.png")))
                except Exception:pass
                raise
            finally:context.close()
        browser.close()
    assert len(results)==4 and all(r.get("done") and r.get("nativeTouchEvidence") and len(r["selected"])==8 and len(r["heroNativeKeys"])==2 for r in results)
    print("SYNTHETIC_WEBKIT_DEVICE_MATRIX_PASS "+json.dumps({"profiles":4,"coverSelections":32,"physicalDevices":0}),flush=True)
finally:
    server.shutdown();server.server_close()
    (out/"result.json").write_text(json.dumps({"scope":"Actual Playwright WebKit engine CSS viewport+touch simulation; not native Safari or physical iOS/iPadOS; external blocked, no real account or mic","profiles":results,"allProfilesPassed":len(results)==4 and all(r.get("done") for r in results)},ensure_ascii=False,indent=2))
