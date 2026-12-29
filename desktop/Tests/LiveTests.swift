import Foundation

func testLive(){
    let p=Pilot()
    p.app(3)
    func arm(){
        p.go("keys","keys-0")
        p.item(5,kind:"key")
        let n=p.d.calls.count
        p.go("live-key","live-8")
        verify(p.e.current.live != nil && !p.e.moving && p.d.calls.count==n,"arming sends nothing")
    }
    let t=p.d.target()!
    for value in [Stroke("A"),Stroke("V",.command),Stroke("Down",.shift),Stroke("Return"),Stroke("Space"),Stroke("Tab"),Stroke("Escape"),Stroke("Delete")] {
        verify(!LiveKey.canOffer(value,t),"ineligible live key")
    }
    let n=p.d.calls.count
    let start=p.presses
    arm()
    let overhead=p.presses-start
    p.now+=450;p.e.pulse()
    p.now+=900;p.e.pulse()
    verify(p.d.lines==1 && p.d.calls.count==n+1,"held live contact")
    p.e.release()
    for k in 2...20 {
        p.now+=451;p.e.pulse();p.e.release()
        p.now+=22;p.e.pulse();p.e.release()
        verify(p.d.lines==k && p.d.calls.count==n+k,"one request per press")
    }
    p.now+=8000;p.e.pulse();p.e.release()
    verify(p.e.current.id=="home" && p.d.calls.count==n+20 && !p.e.moving,"expired press cannot dispatch")
    for mode in 0...4 {
        let old=p.d.calls.count
        p.e.home()
        arm()
        switch mode {
        case 0:p.d.revision+=1
        case 1:p.d.secure=true
        case 2:p.d.rect.h+=1
        case 3:p.d.focus+="2"
        default:p.d.trusted=false
        }
        p.now+=500;p.e.pulse();p.e.release()
        verify(p.e.current.live==nil && p.d.calls.count==old,"interrupted live key")
        p.d.secure=false;p.d.trusted=true
    }
    p.e.home();arm()
    let before=p.d.calls.count
    for _ in 0..<60 {
        p.now+=700;p.e.pulse();p.e.release()
    }
    verify(p.d.calls.count==before+60 && p.e.current.live==nil,"live budget")
    arm()
    for _ in 0..<17 {
        p.now+=7000;p.e.pulse();p.e.release()
    }
    p.now+=1100;p.e.tick()
    verify(p.e.current.id=="home","total elapsed cap")
    arm()
    p.d.waitForAction=true
    p.now+=1000;p.e.pulse();p.e.release()
    verify(p.e.isWorking,"pending key")
    p.e.rest()
    p.d.deferred?(.sent("late"))
    verify(p.e.current.live==nil && !p.e.isWorking,"late delivery cannot restart")
    let basic=Pilot()
    basic.app(3)
    let initial=basic.presses
    for _ in 0..<20 {
        basic.go("keys","keys-0");basic.item(5,kind:"key");basic.finish()
    }
    verify(basic.d.lines==20,"matched reading task")
    let adaptive=Pilot()
    adaptive.app(3)
    let begin=adaptive.presses
    for _ in 0..<20 {
        if adaptive.e.shown.first?.id=="guess" && adaptive.e.shown.first?.title=="Press Down" {
            adaptive.pick("guess")
        } else {
            adaptive.go("keys","keys-0");adaptive.item(5,kind:"key")
        }
        adaptive.finish()
    }
    verify(adaptive.d.lines==20 && adaptive.d.calls==basic.d.calls,"learned shortcut generated identical requests")
    verify(overhead+20 < adaptive.presses-begin,"setup amortized over 20 actions")
    print("Reading task · 20 down arrows after opening the app. Menu \(basic.presses-initial), learned \(adaptive.presses-begin), live \(overhead+20) presses including setup.")
}
