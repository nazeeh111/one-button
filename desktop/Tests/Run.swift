import Foundation
import AppKit

private var checks=0
func verify(_ condition: @autoclosure ()->Bool, _ what:String, file:StaticString=#fileID, line:UInt=#line) {
    checks+=1
    if !condition() {
        print("\(file):\(line): \(what)")
        exit(1)
    }
}

// Travel through ordinary highlighted rows with a single rising and falling
// edge. No direct invocation, querying hidden choices or skipping reviews.
final class Pilot {
    var now=0
    var presses=0
    let d:Practice
    let e:Engine
    init(_ profile:Profile=Profile(at:nil),desk:Practice=Practice()){
        d=desk
        d.traceForTests=true
        e=Engine(port:d,profile:profile,model:CompletionModel.read(URL(fileURLWithPath:"models/portable.json")))
        e.timingBook=TimingBook.read(URL(fileURLWithPath:"desktop/Web/rings.json"))
        e.time={ [weak self] in self?.now ?? 0 }
        e.home()
        wake()
    }
    func wake() {
        guard !e.moving else{return}
        let prior=d.calls.count
        now+=max(1000,e.clock.guardMS)
        e.pulse();e.release();presses+=1
        verify(e.moving && d.calls.count==prior,"wake must be inert")
    }
    func pick(_ id:String){
        wake()
        verify(e.shown.contains{$0.id==id},"\("missing "+id) in "+e.current.id+": "+e.shown.map{$0.id}.joined(separator:" "))
        for _ in 0..<e.shown.count where e.lit?.id != id {now=e.clock.due;e.tick()}
        verify(e.lit?.id==id,"expected "+id)
        now=e.clock.since+e.clock.duration/2
        e.pulse();e.release();presses+=1
    }
    func go(_ ids:String...){for id in ids{pick(id)}}
    func item(_ index:Int,kind:String){
        let id=kind+"-"+String(index)
        while !e.shown.contains(where:{$0.id==id}) {
            let matches=e.shown.filter{row in
                let s=row.id.split(separator:"-")
                return s.count==3 && s[0]=="range" && Int(s[1])!<=index && index<=Int(s[2])!
            }
            verify(matches.count==1,"item \(id) must have one group")
            pick(matches[0].id)
        }
        pick(id)
    }
    func finish(){
        let n=d.calls.count
        verify(e.current.id=="review" && e.shown.first?.id=="cancel","approval starts on cancellation")
        pick("commit")
        verify(d.calls.count==n+1 && e.lastAction?.accepted==true,"one approved action")
    }
    func control(_ index:Int){
        pick("controls")
        item(index,kind:"control")
        finish()
    }
    func app(_ index:Int){
        go("switch","running")
        item(index,kind:"app")
        finish()
        verify(d.appIndex==index,"wrong application")
    }
    func edit(_ index:Int){
        go("keys","keys-1")
        item(index,kind:"key")
        finish()
    }
    func point(_ p:Point){
        while e.current.id=="grid" {
            if e.current.region?.mid==p {pick("here");break}
            let rows=e.shown.filter{$0.cell?.contains(p)==true}
            verify(rows.count==1,"exact point coverage")
            pick(rows[0].id)
        }
    }
    func write(_ text:String){
        for c in text {
            if c==" " {pick("space");continue}
            let i=Int(c.asciiValue!)-97
            go("letters-"+String(i/6),"letter-"+String(c))
        }
    }
}

func testClock(){
    for step in SwitchClock.speeds {
        var c=SwitchClock()
        c.step=step
        c.boundary=220
        verify(c.press(3,now:0) == .wake,"wake")
        verify(c.press(3,now:1000) == .ignored,"held edge")
        c.release()
        verify(c.press(3,now:60) == .ignored,"bounce")
        c.release()
        verify(c.tick(1000000) && c.index==1,"lost frame skips no choices")
        verify(!c.tick(1000001),"full next interval")
        verify(c.press(3,now:1000050) == .check(0,1),"boundary clarification")
        c.release()
        for _ in 0..<8 { _=c.tick(c.due) }
        verify(!c.active && c.press(3,now:c.due+1000) == .wake,"automatic rest never commits")
    }
    let p=Pilot()
    p.e.clock.boundary=220
    p.now=p.e.clock.due;p.e.tick()
    p.now+=5;p.e.pulse();p.e.release()
    verify(p.e.current.id=="late" && p.d.calls.isEmpty,"late press only asks")
    p.pick("late-0")
    verify(p.e.current.id=="list","earlier choice survives")
    p.go("control-0","rest")
    verify(!p.e.moving,"rest")
    p.wake()
    verify(p.e.lit?.id=="cancel","resting at confirmation resets to cancel")
    for _ in 0..<12 {p.now=p.e.clock.due;p.e.tick()}
    verify(!p.e.moving && p.d.calls.isEmpty,"silence")
    p.wake()
    verify(p.e.current.id=="resume-scan" && p.e.clock.step>=4500,"automatic rest offers a slower path")
    p.go("continue-here","cancel","home")
    print("Timing · held, bounced, late, missed and idle input")
}

func tasks(){
    let p=Pilot()
    verify(p.e.model?.offers("pl").contains{$0.label=="please"}==true,"trained words available")
    let initial=p.d.text
    p.control(0)
    p.pick("type")
    p.write("pl")
    let offer=p.e.shown.first(where:{$0.detail=="please"})
    verify(offer != nil,"please offered")
    p.pick(offer!.id)
    verify(p.e.draft=="please " && p.d.text==initial,"private completion")
    p.go("erase","extras","unwrite","extras","capital","letters-0","letter-a")
    verify(p.e.draft=="please A","correction & capital")
    p.go("extras","symbols-0","char-5","insert","cancel")
    verify(p.d.text==initial,"canceled review")
    p.pick("insert")
    p.finish()
    verify(p.d.text=="please A5" && p.e.draft.isEmpty,"approved insertion")
    p.go("type","extras","last","restore")
    verify(p.e.draft==p.d.text,"recovery is inert")
    p.go("type","extras","discard","erase-draft")
    p.edit(11)
    verify(p.d.bold,"edit by shortcut")
    p.go("menu","control-4")
    p.finish()
    verify(!p.d.bold && p.d.text=="please A5","undo by menu")
    p.go("keys","chord","mod-Command","choose-key","group-0")
    p.item(0,kind:"key")
    p.finish()
    verify(p.d.selected,"custom shortcut")
    p.edit(3)
    verify(p.d.scratch==p.d.text,"practice copy")
    p.edit(0)
    verify(p.d.text==initial,"practice undo")
    print("Notebook · corrections, selection, private completion, menu, undo, recovery · \(p.presses) edges")
    let start=p.presses
    p.app(1)
    for i in [0,15,5,14]{p.control(i)}
    verify(p.d.value=="12","7 + 5 = 12")
    p.pick("grid")
    p.point(p.d.controlFrames(.controls)[12].mid)
    p.pick("mouse-Click")
    p.finish()
    verify(p.d.value=="0","raw pointer hits Clear")
    print("Calculator · 7 + 5 and clear · \(p.presses-start) edges")
    let last=p.presses
    p.app(2)
    p.pick("grid")
    let from=p.d.star,to=Point(825,136)
    p.point(from)
    p.pick("mouse-Drag")
    p.point(to)
    verify(p.e.current.aim==to && p.e.current.from==from && p.d.star==from,"drag preview")
    p.finish()
    verify(p.d.star==to,"drag result")
    p.go("grid","here","nudge")
    let depth=p.e.stack.count
    for _ in 0..<50 {p.go("nudge-Left","nudge-Right","use","nudge")}
    verify(depth==p.e.stack.count,"nudging uses bounded history")
    p.go("nudge-Up","use","mouse-Double click")
    p.finish()
    verify(p.d.starBright && p.d.star==Point(p.d.rect.mid.x,p.d.rect.mid.y-1),"nudge and double click")
    print("Light table · exact drag and repeated adjustments · \(p.presses-last) edges")
    p.app(3)
    p.go("scroll","scroll-Down","amount-5")
    p.finish()
    verify(p.d.lines==5,"reading progress")
    p.go("switch","arrange")
    if let range=p.e.shown.first(where:{$0.id.hasPrefix("range-0-")}) {p.pick(range.id)}
    p.pick("tile-Right half")
    p.finish()
    verify(p.d.tile == .right,"window move")
    print("Reading room · scroll and tile")
}

func interruptions(){
    for change in 0...6 {
        let p=Pilot()
        p.go("controls","control-1")
        switch change {
        case 0:p.d.revision+=1
        case 1:p.d.focus="Another"
        case 2:p.d.trusted=false
        case 3:p.d.secure=true
        case 4:p.d.rect.w+=1
        case 5:p.d.appIndex=2
        default:p.d.displays=[Display(id:42,title:"Other",bounds:p.d.rect)]
        }
        p.pick("commit")
        verify(p.d.calls.isEmpty && !p.d.bold && p.e.current.id=="home" && !p.e.moving,"stale destination \(change)")
    }
    let p=Pilot()
    p.d.waitForRead=true
    p.go("controls","stop")
    p.d.readBack?(Observation(p.d.entries(.controls)))
    verify(p.e.current.id=="home","late catalog dropped")
    p.d.waitForRead=false
    p.d.waitForAction=true
    p.go("controls","control-1","commit")
    let proof=p.e.ticket
    p.now+=1200;p.e.pulse();p.e.release()
    verify(p.e.isWorking && p.e.ticket==proof,"no double submit")
    p.d.deferred?(.unknown("Inspect."))
    p.d.deferred?(.observed("late"))
    verify(p.e.current.id=="uncertain" && p.e.lastAction?.kind == .uncertain,"ignore second callback")
    p.pick("home")
    p.d.waitForAction=false
    p.d.secure=true
    p.e.home()
    p.pick("type")
    verify(p.e.current.id=="home" && p.d.calls.isEmpty,"secure text")
    p.pick("grid")
    verify(!p.e.moving && p.d.calls.isEmpty,"secure click")
    p.d.secure=false;p.e.home()
    p.go("type","letters-0","letter-a","return")
    p.app(1)
    p.pick("type")
    verify(p.e.current.id=="transfer","no implicit retargeting")
    p.go("transfer","insert")
    p.d.waitForAction=true
    p.pick("commit")
    p.d.deferred?(.no("No field"))
    verify(p.e.draft=="a","refused insertion keeps text")
    let old=p.e.session
    let resumed=Engine(port:p.d)
    resumed.resume(old)
    verify(resumed.draft=="a" && resumed.stack.isEmpty && !resumed.moving && !resumed.isWorking,"session recovery has no approval")
    print("Interruptions · changed PID, window, focus, field, frame, permission and screen")
}

func routes() throws {
    let p=Pilot()
    p.go("routes","teach","begin")
    p.edit(6)
    p.pick("type");p.write("private")
    p.pick("insert");p.finish()
    p.edit(7)
    p.go("routes","finish","save")
    let steps:[Cue]=[.key("F",1),.write,.key("G",1)]
    verify(p.e.settings.routes==[Route(steps:steps)],"route generalization")
    let json=String(data:try JSONEncoder().encode(p.e.settings),encoding:.utf8)!
    verify(!json.contains("private") && !json.contains("Notebook") && !json.contains("practice."),"route privacy")
    p.app(3)
    let n=p.d.calls.count
    p.go("routes","route-0","begin","continue","cancel")
    verify(p.d.calls.count==n && p.e.guided?.index==0,"cancel guide")
    p.pick("continue");p.finish()
    verify(p.e.guided?.index==1,"one step")
    p.app(0)
    verify(p.e.guided?.index==1,"unrelated action")
    p.pick("continue")
    verify(p.e.current.id=="writer" && p.e.draft.isEmpty,"unbound text slot")
    p.write("new")
    p.go("insert","cancel","insert");p.finish()
    verify(p.e.guided?.index==2,"writer cancellation does not consume step")
    p.go("routes","skip")
    verify(p.e.guided==nil && p.d.text.hasSuffix("new"),"guide done")
    p.go("routes","route-0","forget","clear")
    verify(p.e.settings.routes.isEmpty,"forget route")
    var predictor=NextAction()
    for i in 0..<5 {predictor.observe(steps[i%2])}
    verify(predictor.prediction?.cue == .write,"repeated support")
    predictor.observe(nil)
    verify(predictor.prediction==nil,"cross-app boundary")
    for i in 0..<256 {predictor.observe(steps[i%3])}
    verify(predictor.history.count==128,"bounded predictor")
    print("Learning · teach, inspect, transfer, cancel, correct, skip and forget")
}

@main struct TestRun {
    static func main() throws {
        testClock()
        tasks()
        interruptions()
        try routes()
        try testStorage()
        testRings()
        testPaired()
        testLive()
        testAim()
        try blankSteps()
        testInput()
        testGeometry()
        testPlanner()
        try testRewriting()
        try testMessages()
        testControlTools()
        print("\(checks) assertions passed. All effects isolated.")
    }
}
