"""Quality-only Playwright WebKit 1.62.0 local synthetic viewport smoke.
Not native Safari or physical iOS/iPadOS. No network beyond loopback after official install.
"""
import argparse, json, pathlib, threading, http.server, functools, time, re
from importlib.metadata import version
from playwright.sync_api import sync_playwright, expect
assert version("playwright") == "1.62.0"
parser=argparse.ArgumentParser()
parser.add_argument("dist")
parser.add_argument("out")
args=parser.parse_args()
root=pathlib.Path(args.dist).resolve(strict=True)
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
                for tid in ["btn-take-book","btn-toggle-portal3d","btn-toggle-ambiance","btn-toggle-foley"]:
                    measure(page,tid,r)
                if page.get_by_test_id("btn-toggle-foley").get_attribute("aria-pressed")=="true":tap(page,"btn-toggle-foley")
                r["nativeTouchEvidence"]=prove_actual_touch(page,"en")
                for l in langs:
                    measure(page,"shelf-book-"+l,r)
                    r["selected"].append({"lang":l,"title":select(page,l)})
                r["checks"].append("8 unique decoded covers, 8 real touch single selections without opening")
                select(page,lang)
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
