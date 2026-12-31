import Foundation

// Simulate a supported target applying the edit, then losing its reply.
private final class MissingReply:Practice {
    override func rewrite(_ old:Selection,with text:String)->Receipt{
        let result=super.rewrite(old,with:text)
        return result.accepted ? .unknown("In-process target stopped answering."):result
    }
}

func testRewriting() throws {
    let url=URL(fileURLWithPath:"desktop/Web/rewrite.js")
    guard let core=RewriteRuntime(bundled:url),let example=core.sample() else{
        verify(false,"missing native rewrite engine or sample");return
    }
    let after="Park, M. — 007\nLane, T. — 011\nReed, J. — 042\nLake, A. — 052"
    let p=Pilot(),e=p.e,d=p.d
    let library=RewriteShelf(at:nil,runtime:core)
    e.rewriteRuntime=core;e.rewriteShelf=library;e.home()
    let body=d.text
    p.go("rewrite","inspect")
    verify(e.shown.first?.id=="cancel" && d.selectionReads==0,"read access is a separate decision")
    p.go("cancel","rewrite","inspect","read")
    verify(d.selectionReads==0 && d.text==body && e.current.id=="home","no selection is inert")
    p.go("rewrite","example","back","example","load")
    verify(d.text==example && d.selected && d.selectionReads==0,"sample alone does not authorize access")
    p.go("read","rw-sample","rw-credit","rw-test","rw-reply1","rw-reply0","rw-reply1")
    verify(e.current.id=="rewrite-editor" && d.text==example && d.replacementCount==0,"answers have no side effects")
    p.go("rw-undo","rw-reply1","rw-remember")
    verify(e.shown.first?.id=="cancel" && library.value==RewriteShelf.blank,"saving requires a review")
    p.go("cancel","rw-remember","commit")
    let stored=library.value
    verify(stored != RewriteShelf.blank && !stored.contains("Mina") && !stored.contains("042"),"structural recipe only")
    p.go("rw-review","before","next","prev","back","after","back","cancel")
    verify(d.text==example && d.replacementCount==0,"inspecting and canceling must not replace")
    p.pick("rw-review")
    verify(e.current.isReview && e.shown.first?.id=="cancel","replacement review starts on cancel")
    e.rest();p.wake()
    verify(e.lit?.id=="cancel","rest keeps the selection safe")
    p.pick("commit")
    verify(d.text==after && d.replacementCount==1 && e.recovery?.original==example,"reviewed exact replacement")
    verify(e.rewriteSelection==nil && core.pick("review",0)==nil,"discard working source on exit")
    p.go("rewrite","restore","read","cancel")
    verify(d.text==after && d.replacementCount==1,"canceling a restoration is inert")
    d.text=after+"!"
    p.go("rewrite","restore","read")
    verify(d.text==after+"!" && d.replacementCount==1 && e.current.id=="home","changed result blocks recovery")
    d.text=after
    p.go("rewrite","restore","read","commit")
    verify(d.text==example && d.replacementCount==2 && e.recovery==nil,"authorized restore at exact position")
    d.text="Red Moon / 009\nRise Over Venice / 060"
    func recall(){
        p.go("rewrite","inspect","read","rw-library","rw-saved0","rw-use","rw-review")
    }
    recall()
    d.text="Red Moon / 010\nRise Over Venice / 060"
    p.pick("commit")
    verify(d.replacementCount==2 && e.current.id=="home","content changed since review")
    recall()
    d.selected=false
    p.pick("commit")
    verify(d.replacementCount==2,"selection disappeared")
    d.selected=true
    recall()
    d.revision+=1
    p.pick("commit")
    verify(d.replacementCount==2 && e.rewriteSelection==nil,"window changed since review")
    recall()
    d.secure=true
    p.pick("commit")
    let reads=d.selectionReads
    p.pick("rewrite")
    verify(d.selectionReads==reads && d.replacementCount==2,"protected input")
    d.secure=false;e.home()
    recall()
    p.pick("commit")
    verify(d.text=="Moon, R. — 010\nVenice, R. — 060" && d.replacementCount==3,"transfer across unfamiliar lines")
    p.go("rewrite","forget")
    verify(e.recovery==nil && library.value==stored,"independent forgetting")
    p.go("rewrite","inspect","read","rw-library","rw-saved0","rw-forget","cancel","rw-forget","commit")
    verify(library.value==RewriteShelf.blank,"forget recipe")
    p.pick("rw-exit")
    verify(e.current.id=="home" && e.rewriteSelection==nil,"leave via visible switch")
    let t=d.target()!
    verify(Selection(t,1,"café") != Selection(t,1,"cafe\u{301}"),"preserve source code units")
    verify(Selection(t,2,"hello") != Selection(t,1,"hello"),"preserve range")
    verify(Selection(t,0,"a\u{202e}b")==nil && Selection(t,-1,"a")==nil,"reject unusable selection")
    verify(core.open("ordinary text",library:stored,step:12000) != nil,"slow pace")
    verify(core.pick("library",999)==nil && core.pick("library",1)==nil,"outdated edge clears the bridge")
    verify(core.check("{\"format\":\"unknown\",\"recipes\":[]}")==nil,"future formats refused")

    // Start with no previous replies. Leave the highlight alone twice and
    // resume through the same physical channel without re-entering answers.
    let test=Pilot(desk:MissingReply())
    test.e.rewriteRuntime=core;test.e.rewriteShelf=RewriteShelf(at:nil,runtime:core);test.e.home()
    test.go("rewrite","example","load","read","rw-sample","rw-credit","rw-test","rw-except","rw-spell","rw-letters4","rw-char1","rw-done")
    test.go("rw-reply1","rw-reply0","rw-reply1","rw-probe","rw-skip","rw-review")
    let n=test.d.selectionReads
    for trial in 0..<2 {
        for _ in 0..<(test.e.shown.count*test.e.clock.cycles) {test.now=test.e.clock.due;test.e.tick()}
        verify(!test.e.moving && test.d.replacementCount==0 && test.d.selectionReads==n,"silence cannot authorize an edit or fresh read")
        test.wake()
        verify(test.e.current.id=="resume-scan" && test.e.clock.step >= (trial==0 ? 4500:6500),"slow menu grows after another miss")
    }
    test.pick("more-time")
    verify(test.e.current.id=="rewrite-authorize" && test.e.lit?.id=="cancel","resume at cancel, no queued approval")
    verify(test.e.clock.step>=6500 && test.e.settings.step==1600,"extra time does not rewrite settings")
    test.pick("commit")
    verify(test.d.text==after.replacingOccurrences(of:"Reed",with:"z"),"one-off spelling through shared native runtime")
    verify(test.e.current.id=="uncertain" && test.d.replacementCount==1,"ambiguous receipt never retries")
    test.go("home","rewrite","restore","read","commit")
    verify(test.d.replacementCount==2 && test.d.text==example,"explicit undo after uncertain effect")
    test.pick("home")
    test.d.revision+=1;test.e.home()
    verify(test.e.recovery==nil,"release retained replacement on target change")
    let limited=test.d.target()!
    let moved=Selection(limited,1,example)!
    let count=test.d.selectionReads
    verify(test.d.selectedText(at:limited,checking:moved)==nil && test.d.selectionReads==count,"reject moved range before reading its text")
    print("Unconfirmed write · \(test.presses) switch movements, two full rests, one-off spelling, no automatic retry")

    // Direct, private edit of multiple parts with an unfamiliar name. The
    // personal message library must never be requested by this path.
    let repair=Pilot(desk:MissingReply())
    repair.e.rewriteRuntime=core
    repair.e.rewriteShelf=RewriteShelf(at:nil,runtime:core)
    var accesses=0
    repair.e.wordStorage={accesses+=1;return nil}
    let initial="light one\r\n\tblue blue blue\nlast"
    let changed="a one\r\n\tzivra zivra blue\nlast"
    repair.d.text=initial;repair.d.selected=true;repair.e.home()
    repair.go("rewrite","word-edit","cancel")
    verify(repair.d.selectionReads==0 && repair.d.replacementCount==0,"read refusal leaves the selection private")
    func twoLines(){
        repair.go("rewrite","word-edit","read","rw-part1","rw-change","rw-at1","rw-bands")
        repair.go("rw-band3","rw-band1","rw-band3","rw-band2","rw-band0","rw-exact")
        repair.go("rw-letterz","rw-letteri","rw-letterv","rw-letterr","rw-lettera","rw-endWord")
        repair.go("rw-suggested","rw-fix","rw-choose","rw-pair2","rw-another","rw-part0")
        repair.go("rw-change","rw-at1","rw-spell","rw-letters0","rw-char0","rw-done","rw-review")
        verify(repair.e.shown.first?.id=="cancel" && repair.e.current.isReview,"read both versions or cancel")
    }
    twoLines()
    repair.go("before","back","after","back","cancel","rw-review")
    verify(repair.d.text==initial && repair.d.replacementCount==0 && accesses==0,"no private shelf or write before authorization")
    repair.d.text=initial+"?"
    repair.pick("commit")
    verify(repair.d.replacementCount==0 && repair.d.text==initial+"?","other application changed selection")
    repair.d.text=initial;repair.d.selected=true
    twoLines()
    repair.pick("commit")
    verify(sameUnits(repair.d.text,changed) && repair.d.replacementCount==1,"two lines in one request preserve tabs and line endings")
    verify(repair.e.current.id=="uncertain" && repair.e.rewriteSelection==nil,"lost reply drops working session")
    repair.go("home","rewrite","restore","read","commit")
    verify(sameUnits(repair.d.text,initial) && repair.d.replacementCount==2 && accesses==0,"separate restore and never a private shelf read")
    repair.pick("home")
    print("Edit multiple parts · \(repair.presses) switch movements, stale text, uncertain reply and restore")

    // A saved technique can be inspected and forgotten with no active
    // selection, document read, file picker, or system access grant.
    try library.update(stored,runtime:core)
    let initialReads=d.selectionReads
    d.selected=false;d.trusted=false
    e.home()
    p.go("settings","saved-rewrites","entry-0","next","prev","forget","cancel")
    verify(library.value==stored,"cancel library removal without reading another document")
    p.go("forget","confirm","back","home")
    verify(d.selectionReads==initialReads && library.value==RewriteShelf.blank,"forget without an accessible target")
    verify(core.removing(stored,-1)==nil && core.removing(stored,1)==nil,"refuse unlisted removal")
    let directory=URL(fileURLWithPath:FileManager.default.currentDirectoryPath)
        .appendingPathComponent("work/native/rewrite-"+UUID().uuidString)
    let path=directory.appendingPathComponent("rewrites.json")
    defer{try? FileManager.default.removeItem(at:directory)}
    let shelf=RewriteShelf(at:path,runtime:core)
    verify(!FileManager.default.fileExists(atPath:path.path),"loading a blank library never writes it")
    try shelf.update(stored,runtime:core)
    verify(RewriteShelf(at:path,runtime:core).value==stored,"reopen saved rewrites")
    let future=Data("{\"format\":\"future\"}".utf8)
    try future.write(to:path,options:.atomic)
    let invalid=RewriteShelf(at:path,runtime:core)
    verify(invalid.protected,"protect newer schemas")
    for record in [shelf,invalid]{
        do{try record.update(RewriteShelf.blank,runtime:core);verify(false,"stale or unsupported shelf overwritten")}catch{}
        let previous=try Data(contentsOf:path)
        verify(previous==future && record.protected,"leave bytes alone")
    }
    print("Rewrite · \(p.presses) switch movements through native practice, shared JS, review, restore, transfer and refusal")
}
