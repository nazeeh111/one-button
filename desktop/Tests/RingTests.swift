import Foundation

extension Pilot {
    func ring(_ index:Int,_ slip:Int?=nil,delta:Int=250,slope:Int=36){
        guard let first=e.current.round else {verify(false,"expected a ring page");return}
        let original=d.calls.count
        for step in 0..<first.code.budget {
            guard let r=e.current.round else{break}
            verify(r.code.left.contains(index),"removed intended control")
            let delay=step==slip ? 917:r.code.schedule[index][step]+delta+step*slope+((step%2)==0 ? -160:160)
            let end=r.since+delay
            while now<end {
                now=min(now+32,end)
                e.tick()
            }
            e.pulse();e.release();presses+=1
        }
        verify(e.current.id=="review" && d.calls.count==original,"only a proposal")
    }
}

func testRings(){
    let p=Pilot()
    let book=p.e.timingBook!
    for n in [2,5,8,9,12,28,64] {
        for i in 0..<n {
            for slip in -1..<8 {
                var c=Contact(book:book,count:n,protect:slip != -1)!
                var answer=Contact.Result.interrupted
                for j in 0..<c.budget {
                    let delay=380-43*j+(j%2==0 ? -160:160)
                    let t=j==slip ? (i%2==0 ? 0:c.limit):c.schedule[i][j]+delay
                    answer=c.press(t)
                    if c.done{break}
                }
                verify(answer == .review(i),"contact \(n) \(i) \(slip)")
                verify(c.press(1) == .interrupted,"finished code cannot authorize anything")
            }
        }
    }
    verify(Contact(book:book,count:1,protect:true)==nil && Contact(book:book,count:65,protect:false)==nil,"code limits")
    for i in [0,1,2,3,4] {
        p.go("rings","protect")
        p.ring(i,i%3)
        verify(p.e.shown[1].title=="Press "+p.d.controlTitles(.controls)[i],"exact review")
        p.go("cancel","home")
    }
    // A deliberate early second press makes Bold look exactly like Undo.
    // Retain all three measurements and explicitly rule out Undo.
    for sequence in [[1890,2110,1450],[2550,4090,1450]] {
        p.go("rings","fast")
        for gap in sequence {
            let destination=p.e.current.round!.since+gap
            while p.now<destination {p.now=min(destination,p.now+30);p.e.tick()}
            p.e.pulse();p.e.release()
        }
        if sequence[0]==1890 {
            verify(p.e.current.id=="review" && p.e.shown[1].title=="Press Undo","wrong proposal was visible")
            p.go("why","back")
        } else {
            verify(p.e.current.id=="retry-ring","no plausible quick match")
        }
        p.pick("recover")
        verify(p.e.current.round?.code.taps==sequence,"correction reuses evidence")
        for _ in 3..<8 {
            guard let c=p.e.current.round else{break}
            let end=c.since+c.code.schedule[1][c.code.taps.count]+730
            while p.now<end {p.now=min(p.now+25,end);p.e.tick()}
            p.e.pulse();p.e.release()
        }
        verify(p.e.current.id=="review" && p.e.shown[1].title=="Press Bold" && !p.d.bold,"recovered proposal did not act")
        p.go("cancel","home")
    }
    p.app(1)
    for index in [0,15,5,14] {
        p.go("rings","fast")
        p.ring(index,delta:410,slope:-65)
        p.finish()
    }
    verify(p.d.value=="12","calculate by rings")
    p.go("rings","protect")
    p.ring(6,1)
    p.d.revision+=1
    p.pick("commit")
    verify(p.d.value=="12" && !p.e.moving,"stale ring approval")
    p.go("rings","fast")
    p.now+=500;p.e.tick()
    verify(!p.e.moving && p.e.current.id=="rings","stalled ring frame")
    p.pick("fast")
    for _ in 0..<250 {p.now+=32;p.e.tick()}
    verify(p.e.current.id=="rings" && !p.e.moving,"no press is not a choice")
    p.pick("slow")
    p.e.rest()
    verify(p.e.current.id=="rings","rest interrupts rings")
    p.pick("fast")
    p.d.appIndex=0
    p.now+=80;p.e.tick();p.e.pulse();p.e.release()
    verify(p.e.current.id != "review","front app change must stop")
    let t=p.d.target()!
    let rows=(0..<100).map {i in Row(String(i),"Reused label",marker:Box(i%17*49,i/17*44,22,22)){_ in} }
    let duplicate=Row("another","Reused label",marker:rows.first!.marker){_ in}
    let noBox=Row("hidden","Off page"){_ in}
    let many=RingMap(rows+[duplicate,noBox],t)
    verify(many.spots.count==100 && many.spots.first?.choices.count==2,"same spot separation")
    verify(many.batch(64).count==36 && many.all.count==102,"all targets available")
    p.e.home()
    p.e.showRings(many,t)
    p.go("next-rings")
    verify(p.e.current.spots.count==36 && p.e.current.spots[0]==many.spots[64].at,"unfamiliar second page")
    p.go("next-rings","fast")
    let proposal=many.spots[0]
    for i in 0..<4 {
        guard let r=p.e.current.round else{break}
        let end=r.since+r.code.schedule[0][i]+350
        while p.now<end {p.now=min(p.now+30,end);p.e.tick()}
        p.e.pulse();p.e.release()
    }
    verify(p.e.current.id=="list" && p.e.shown.prefix(2).map{$0.id}==proposal.choices.map{$0.id},"shared marker prompts second selection")
    print("Rings · all slip positions, dynamic menus, stale app, duplicate frames and 100 fresh targets")
}

func testPaired(){
    let p=Pilot()
    p.go("lines","balanced")
    let r=p.d.rect
    let pt=Point(697,380)
    let t=4800,x=Double(pt.x*t)/Double(r.w-1),y=Double(pt.y*t)/Double(r.h-1)
    let ideal=[x,Double(t)-x,y,Double(t)-y]
    for (index,v) in ideal.enumerated(){
        verify(p.e.current.sweep?.title==["Right","Left","Down","Up"][index],"direction")
        p.pressLine(Aim.nearest(v)+225+80*index)
    }
    verify(p.e.current.id=="mark" && p.e.current.aim==pt && p.d.calls.isEmpty,"linear drift reconstruction")
    p.go("use","mouse-Move only")
    p.finish()
    verify(p.d.pointer==pt,"approved four-pass location")
    print("Paired sweeps · four directions, changing delay and exact approved point")
}
