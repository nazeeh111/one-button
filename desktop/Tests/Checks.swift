import Foundation
import CoreGraphics

func testStorage() throws {
    let fm=FileManager.default
    let url=URL(fileURLWithPath:"work/native/profile-"+UUID().uuidString+".json")
    defer {try? fm.removeItem(at:url)}
    let profile=Profile(at:url)
    verify(!profile.protected && profile.settings==Preferences(),"first read")
    var candidate=profile.settings
    candidate.routes=[Route(steps:[.write,.scroll("Left",1),.key("A",1)])]
    try profile.update(candidate)
    verify(Profile(at:url).settings==candidate,"first write read back")
    let validData=try Data(contentsOf:url)
    var copy=candidate
    copy.version=3
    var attempted=false
    do {try profile.update(copy);attempted=true} catch {}
    let after=try Data(contentsOf:url)
    verify(after==validData && !attempted,"unknown version write")
    for bad in [Data("{".utf8),try JSONEncoder().encode(copy),Data(repeating:0,count:65537)] {
        try bad.write(to:url)
        let protected=Profile(at:url)
        do {try protected.update(candidate);attempted=true} catch {}
        let read=try Data(contentsOf:url)
        verify(protected.protected && !attempted && read==bad,"unrecognized profile must survive")
    }
    do {try profile.update(candidate);attempted=true} catch {}
    verify(!attempted && profile.protected,"concurrent edit detected")
    verify(!Route(steps:[]).valid && !Route(steps:Array(repeating:.write,count:17)).valid,"route limits")
    for bad:Cue in [.key("unknown",0),.key("A",16),.key("A",-1),.scroll("unknown",1),.scroll("Left",100),.tile("unknown")] {
        verify(!Route(steps:[bad]).valid,"invalid cue")
    }
    verify(cleanLabel("one\n\t two\u{202e}three")=="one twothree","clean labels")
    let prefix=String(repeating:"a",count:130)
    verify(AX.actionName(prefix+"…") != AX.actionName(prefix),"do not erase a distinguishing suffix")
    verify(AX.actionName("Mute\n\t  piano")=="Mute piano","a line break stays a word boundary")
    verify(AX.actionName("Delete\u{202e}Copy")==nil && AX.actionName(String(repeating:"x",count:513))==nil,"unsafe or overlong names are omitted")
    print("Profiles · readback, stale write, unknown versions, bounded routes")
}

func testInput() {
    verify(Set(Stroke.codes.values).count==Stroke.codes.count,"unique key positions")
    for key in Stroke.codes.keys {
        for mask in 0..<16 {
            let k=Stroke(key,Mods(rawValue:mask))
            let events=Input.key(k) ?? []
            verify(events.map{$0.type}==[.keyDown,.keyUp],"balanced keyboard events")
            verify(events.allSatisfy{$0.flags==Input.flags(k.mods) && $0.getIntegerValueField(.keyboardEventKeycode)==Int64(Stroke.codes[key]!)},"exact key and modifiers")
        }
    }
    verify(Input.key(Stroke("missing"))==nil && Input.key(Stroke("A",Mods(rawValue:16)))==nil,"invalid key")
    for message in ["Résumé 😃 déjà vu","👋🏽✅🌈 Á literal \u{2603}","موجة","一つのボタン",String(repeating:"z",count:512)] {
        let pair=Input.text(message) ?? []
        verify(pair.count%2==0 && !pair.isEmpty,"Unicode sequence")
        var restored=[UInt16]()
        for i in stride(from:0,to:pair.count,by:2){
            verify(pair[i].type == .keyDown && pair[i+1].type == .keyUp,"balanced text sequence")
            var length=0,buf=[UniChar](repeating:0,count:32)
            pair[i].keyboardGetUnicodeString(maxStringLength:32,actualStringLength:&length,unicodeString:&buf)
            verify(length>0 && length<=16,"bounded text chunks")
            restored.append(contentsOf:buf.prefix(length))
        }
        verify(restored==Array(message.utf16),"Unicode round trip")
    }
    for s in ["","\u{0}","next\r","send\n","a\tb","\u{2028}",String(repeating:"z",count:513)]{
        verify(Input.text(s)==nil,"invalid or submitting text")
    }
    let a=Point(-128,37),b=Point(320,-26)
    for button in MouseButton.allCases {
        let pair=Input.pointer(button,a,button == .drag ? b:nil) ?? []
        let up=pair.filter{[.leftMouseUp,.rightMouseUp].contains($0.type)}
        let down=pair.filter{[.leftMouseDown,.rightMouseDown].contains($0.type)}
        verify(pair.first?.type == .mouseMoved && pair.first?.location==CGPoint(x:a.x,y:a.y),"pointer start")
        verify(up.count==down.count && up.count==(button == .double ? 2:button == .move ? 0:1),"balanced pointer")
        if button == .drag {
            verify(pair.filter{$0.type == .leftMouseDragged}.count==24 && pair.last?.location==CGPoint(x:b.x,y:b.y),"drag endpoint")
        }
        if button == .secondary {verify(up.first?.type == .rightMouseUp,"right click")}
        if button == .double {verify(up[1].getIntegerValueField(.mouseEventClickState)==2,"double click state")}
        if button == .command {verify(pair.allSatisfy{$0.flags.contains(.maskCommand)},"command click")}
    }
    verify(Input.pointer(.drag,a,nil)==nil && Input.pointer(.primary,a,b)==nil,"invalid pointer")
    for direction in Direction.allCases {
        for n in [1,5,15] {
            let evt=Input.scroll(direction,n)
            let dx=evt?.getIntegerValueField(.scrollWheelEventDeltaAxis2)
            let dy=evt?.getIntegerValueField(.scrollWheelEventDeltaAxis1)
            verify(dx==Int64(direction == .left ? n : direction == .right ? -n:0) && dy==Int64(direction == .up ? n:direction == .down ? -n:0),"scroll \(direction.rawValue) \(n)")
        }
    }
    verify(Input.scroll(.down,50)==nil,"invalid scroll")
    print("Input · \(Stroke.codes.count*16) key combinations, exact Unicode, pointer, drag and scroll events built, never posted")
}

func testGeometry(){
    for w in 1...21 {for h in 1...21 {
        let r=Box(-17,34,w,h)
        let parts=r.parts
        verify((w*h==1 && parts.isEmpty) || parts.reduce(0){$0+$1.w*$1.h}==w*h,"no missing area")
        for dy in 0..<h { for dx in 0..<w {
            let p=Point(r.x+dx,r.y+dy)
            var region=r
            while region.w>1 || region.h>1 {
                let match=region.parts.filter{$0.contains(p)}
                verify(match.count==1 && match[0].w*match[0].h<region.w*region.h,"disjoint and shrinking")
                region=match[0]
            }
            verify(region.mid==p,"all points addressable")
        }}
    }}
    let first=Box(0,36,1511,946),other=Box(-1920,-12,1920,1080)
    verify(Geometry.adjusted(first,.left,[first,other],restore:nil)==Box(0,36,755,946),"odd left")
    verify(Geometry.adjusted(first,.right,[first,other],restore:nil)==Box(755,36,756,946),"odd right")
    verify(Geometry.adjusted(first,.next,[first,other],restore:nil)?.mid==other.mid,"negative origin")
    verify(Geometry.adjusted(first,.restore,[first],restore:other)==nil,"removed monitor")
    verify(Geometry.adjusted(first,.next,[first],restore:nil)==nil,"sole monitor")
    for rect in [Box(0,0,6016,3384),Box(-5120,-122,5120,2880),Box(0,0,1,10000)] {
        for pt in [Point(rect.x,rect.y),Point(rect.x+rect.w-1,rect.y+rect.h-1),rect.mid] {
            let test=Pilot()
            test.d.rect=rect;test.e.home()
            test.pick("grid")
            test.point(pt)
            test.pick("mouse-Move only")
            test.finish()
            verify(test.d.pointer==Point(pt.x-rect.x,pt.y-rect.y),"large display")
        }
    }
    print("Geometry · 53,361 points, 441 small displays, 6K and negative coordinates")
}
