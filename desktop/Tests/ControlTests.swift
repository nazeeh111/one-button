import Foundation

private final class StudioDesk:Practice {
    var names=["Mute guitar","Mute voice","Mute all","Solo guitar"]
    var chosen=[String]()
    var reads=0
    var partial=false
    override func controlTitles(_ area:Area)->[String] { names }
    override func button(_ s:String){chosen.append(s)}
    override func read(_ area:Area,for target:Target,then:@escaping (Observation)->Void){
        reads+=1
        if partial {then(Observation(entries(area),"Short",partial:true));return}
        super.read(area,for:target,then:then)
    }
}

func testControlTools(){
    let url=URL(fileURLWithPath:"desktop/Web/rewrite.js")
    guard let core=RewriteRuntime(bundled:url) else{verify(false,"tool runtime");return}
    let desk=StudioDesk()
    let p=Pilot(desk:desk),e=p.e
    e.rewriteRuntime=core
    e.home()
    func path(_ keys:String){for name in keys.split(separator:" "){p.pick("tool-"+name)}}
    func has(_ id:String)->Bool {e.shown.contains{$0.id==id}}
    func controls(){p.go("my-tools","on-screen")}
    controls()
    path("new teach0")
    let empty=e.toolShelf
    desk.names[0]="Mute all"
    path("keep")
    verify(e.current.id=="home" && e.toolShelf==empty,"stale lesson cannot land")
    desk.names[0]="Mute guitar"
    controls()
    path("new teach0 keep teach teach2 no")
    let before=e.toolShelf
    path("ask whyIn back whyOut back back teach teach1 yes")
    verify(e.toolShelf != before && !e.toolShelf!.contains("Solo"),"no other labels are kept in the book")
    path("undo")
    verify(e.toolShelf==before,"undo question")
    path("teach teach1 yes exit")
    let lesson=e.toolShelf
    verify(desk.calls.isEmpty && !e.toolsOpen,"teaching has no external effect")
    desk.appIndex=1;desk.revision+=1
    desk.names=["Different","Mute all","Piano • Mute","Mute reeds"]
    desk.partial=true
    e.home()
    p.go("my-tools","in-menu")
    verify(e.current.note.contains("Partial") && has("tool-control2") && !has("tool-control1"),"transfer to menus in another app")
    path("control2")
    verify(e.current.id=="review" && e.shown.first?.id=="cancel" && desk.chosen.isEmpty,"separate review")
    p.pick("cancel")
    path("control3")
    desk.names[3]="Mute master"
    p.pick("commit")
    verify(desk.chosen.isEmpty,"stale effect refused")
    e.home()
    controls()
    path("control2")
    p.finish()
    verify(desk.chosen==["Piano • Mute"] && e.toolShelf==lesson,"exactly one approved action in another app")
    controls()
    desk.names[2]="Changed"
    path("control2")
    verify(e.current.id=="home" && desk.chosen.count==1,"stale review refused")
    controls()
    path("all control1")
    verify(e.current.note.contains("Mute all"),"direct override")
    desk.revision+=1
    p.pick("commit")
    verify(desk.chosen.count==1,"wrong window refused")
    desk.secure=true;e.home()
    let count=desk.reads
    p.pick("my-tools")
    verify(!has("on-screen") && !has("in-menu"),"protected target")
    p.pick("manage-tools")
    path("set0 examples eg1 read back forget back back back back clear back clear forget exit")
    verify(desk.reads==count && e.toolShelf==empty && !e.toolsOpen,"private management without reading controls")
    desk.secure=false;desk.partial=false;desk.names=[];e.home()
    controls()
    verify(has("tool-exit") && !has("tool-new"),"empty catalog")
    path("exit")
    desk.names=["Start now"];desk.waitForRead=true
    controls()
    p.pick("stop")
    desk.readBack?(Observation(desk.entries(.controls)))
    verify(e.current.id=="home" && !e.toolsOpen,"late snapshot expires")
    verify(desk.selectionReads==0,"no selection reads")
    testQuickChoices(core)
}

private func testQuickChoices(_ core:RewriteRuntime){
    let d=StudioDesk(),p=Pilot(desk:d),e=p.e
    e.rewriteRuntime=core
    d.names=["Arm guitar","Mute guitar","Arm piano","Mute all"]+(4..<23).map{"Other "+String($0)}+["Piano · Mute"]
    e.home()
    p.go("my-tools","quick","quick-back")
    func ask(_ i:Int){
        p.pick("controls")
        p.item(i,kind:"control")
    }
    ask(0);p.finish()
    verify(e.quickHistory==nil,"default is no label history")
    p.go("my-tools","quick","quick-enable")
    let blank=e.quickHistory
    verify(blank != nil,"explicit opt in")
    ask(0);p.pick("cancel");e.home()
    verify(e.quickHistory==blank,"no learning from cancellation")
    ask(0);p.finish()
    ask(1);p.finish()
    d.appIndex=1;d.revision+=1;e.home()
    ask(2);p.finish()
    let example=e.quickHistory!
    verify(!example.contains("Other") && !example.contains("all"),"keep words from approved controls only")
    p.pick("menu")
    verify(e.shown.first?.id != "quick-pick" && e.shown.contains{$0.id=="quick-pick" && $0.title.contains("Piano")},"analogy across applications, same first position")
    p.pick("quick-pick")
    verify(e.current.id=="review" && e.shown.first?.id=="cancel" && e.current.note.contains("Piano"),"shortcut opens normal review")
    p.pick("cancel")
    verify(e.quickHistory==example,"cancel does not teach")
    p.item(3,kind:"control")
    verify(e.current.note.contains("Mute all"),"every command still available")
    p.go("home","controls","quick-pick")
    d.names[23]="Mute everyone"
    p.pick("commit")
    verify(e.quickHistory==example && !d.chosen.contains("Mute everyone"),"stale action does not change prediction")
    d.names[23]="Piano · Mute"
    e.home()
    p.go("controls","quick-pick")
    p.finish()
    verify(d.chosen.last=="Piano · Mute","new combination only on approval")
    p.go("my-tools","quick","quick-choices","quick-choice1","quick-remove","quick-back","quick-remove","quick-forget")
    verify(e.quickHistory?.contains("null")==true,"erase without a fictitious transition")
    p.go("quick-stop","quick-back","quick-stop","quick-forget")
    verify(e.quickHistory==nil && !e.toolsOpen,"turn prediction off and forget")
    p.pick("controls")
    verify(!e.shown.contains{$0.id=="quick-pick"},"disabling removes shortcut")
    p.go("home","my-tools","quick","quick-enable")
    ask(1);p.finish()
    verify(e.quickHistory != nil,"explicit re-enable")
    p.go("settings","predict","off")
    verify(e.quickHistory==nil && !e.settings.learning,"turn off also forgets the Quick choice label history")
    print("Quick choice · \(p.presses) switch movements, consent, analogy, cancellation, override and erasure")
}
