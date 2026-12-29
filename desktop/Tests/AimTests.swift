import Foundation

extension Pilot {
    func pressLine(_ offset:Int, release:Bool=true){
        guard let s=e.current.sweep else {verify(false,"not in a pass");return}
        let destination=s.since+Aim.lead+offset
        while now<destination {
            now=min(destination,now+33)
            e.tick()
        }
        e.pulse()
        if release {e.release()}
        presses+=1
    }
    func useLines(_ p:Point,_ delay:Int=230){
        guard let s=e.current.sweep else {verify(false,"not in a pass");return}
        let r=s.region
        let x=Aim.nearest(Double((p.x-r.x)*s.duration)/Double(max(1,r.w-1)))
        let y=Aim.nearest(Double((p.y-r.y)*s.duration)/Double(max(1,r.h-1)))
        pressLine(x+delay)
        pressLine(y+delay)
        pressLine(s.duration-x+delay)
        verify(e.current.id=="mark" && e.current.aim==p,"canceled shared delay")
    }
}

func testAim() {
    let p=Pilot()
    let from=Point(231,185),to=Point(790,140)
    p.go("lines","start-lines")
    verify(p.e.current.sweep?.duration==4800,"normal tempo")
    p.useLines(from)
    verify(p.d.calls.isEmpty,"no automatic click")
    p.go("use","line-drag","slow-lines")
    p.useLines(to,400)
    p.pick("use")
    verify(p.e.current.aim==to && p.e.current.from==from,"line drag review")
    p.finish()
    verify(p.d.calls.last == .mouse(.drag,from,to),"one drag")
    p.go("lines","start-lines")
    p.useLines(to)
    p.go("zoom","start-lines")
    let small=p.e.current.sweep!.region
    verify(small.w==240 && small.h==115 && small.contains(to),"quarter size refinement")
    p.useLines(to)
    p.go("again")
    p.pressLine(1300,release:false)
    p.now+=50;p.e.tick();p.e.pulse()
    verify(p.e.current.sweep?.phase==1,"held edge advances once")
    p.e.release()
    p.now+=90;p.e.tick();p.e.pulse();p.e.release()
    verify(p.e.current.sweep?.phase==1,"bounce suppressed")
    p.e.rest()
    verify(!p.e.moving && p.e.current.id=="line-setup","rest stops an active sweep")
    p.pick("start-lines")
    for _ in 0..<250 {p.now+=33;p.e.tick()}
    verify(!p.e.moving && p.e.current.id=="line-setup","missed pass stops")
    p.pick("start-lines")
    p.now+=900
    p.e.pulse();p.e.release()
    verify(p.e.current.id=="line-setup","frame stall")
    p.pick("start-lines")
    p.pressLine(600);p.pressLine(1900)
    p.d.revision+=1
    p.pressLine(4440)
    verify(p.d.calls.count==1 && p.e.current.id=="home" && !p.e.moving,"stale point")
    p.go("lines","start-lines")
    p.useLines(to)
    p.go("adjust","home")
    verify(p.d.calls.count==1,"abandoned guess")
    let r=Box(-420,33,1512,982)
    for dx in 0..<r.w {
        for dy in [0,530,r.h-1] {
            let u=Double(dx*4800)/Double(r.w-1)
            let v=Double(dy*4800)/Double(r.h-1)
            for lag in [-500,0,149,824,1900] {
                let times=[u,v,4800-u].map{Aim.nearest($0+Double(lag))}
                let solution=Aim.decode(r,4800,times)!
                verify(solution.point==Point(r.x+dx,r.y+dy),"translated and edge alignment")
                let sub=Aim.smaller(r,at:solution.point)
                verify(sub.contains(solution.point) && r.contains(Point(sub.x,sub.y)) && r.contains(Point(sub.x+sub.w-1,sub.y+sub.h-1)),"refinement fits")
            }
        }
    }
    for n in [1,2,3,4,5,100] {
        let b=Box(12,-31,n,n)
        let small=Aim.smaller(b,at:b.mid)
        verify(small.contains(b.mid) && (n==1 || small.w<n),"zoom terminates")
    }
    verify(Aim.decode(r,4800,[0,0])==nil && Aim.decode(r,4800,[0,0,6801])==nil,"invalid pass")
    print("Line aiming · edge coverage, zoom, correction, hold, delay, stale targets, interrupted pass and drag")
}

func blankSteps() throws {
    let p=Pilot()
    p.go("routes","teach","begin")
    p.app(1);p.control(3)
    p.go("grid","here","mouse-Move only");p.finish()
    p.go("routes","finish","save")
    let r=p.e.settings.routes[0]
    verify(r.steps == [.chooseApp,.chooseItem("Controls"),.choosePoint],"portable placeholders")
    let raw=String(data:try JSONEncoder().encode(r),encoding:.utf8)!
    for secret in ["Calculator","practice.1","÷","480","230"] {
        verify(!raw.contains(secret),"no captured target")
    }
    p.go("routes","route-0","begin","continue","app-2")
    p.finish()
    verify(p.d.appIndex==2 && p.e.guided?.index==1,"rebind app")
    p.go("continue","control-0")
    p.finish()
    verify(p.d.starBright && p.e.guided?.index==2,"rebind control")
    p.go("continue","zone-1","here","mouse-Move only")
    p.finish()
    verify(p.e.guided==nil && p.d.pointer.y<100,"rebind point")
    print("Routes · new destination, new control and new point")
}
