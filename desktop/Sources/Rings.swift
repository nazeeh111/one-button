import Foundation

// A ring binds to a *snapshot* of possible host actions, never to an
// instruction learned from another application. Dense targets share a
// marker and are separated by a short ordinary menu after timing.
struct RingMap {
    struct Spot {
        let at:Point
        var choices:[Row]
    }
    let all:[Row]
    var spots=[Spot]()
    init(_ rows:[Row],_ t:Target) {
        all=rows
        for row in rows {
            guard let b=row.marker,b.valid,t.displays.contains(where:{$0.bounds.contains(b.mid)}),
                  t.frame?.contains(b.mid) != false else {continue}
            let point=b.mid
            func distance(_ other:Point)->Int {
                let x=point.x-other.x,y=point.y-other.y
                return x*x+y*y
            }
            if let index=spots.indices.min(by:{distance(spots[$0].at)<distance(spots[$1].at)}),
               distance(spots[index].at)<40*40 {
                spots[index].choices.append(row)
            } else {
                spots.append(Spot(at:point,choices:[row]))
            }
        }
    }
    func batch(_ start:Int)->[Spot] {Array(spots.dropFirst(start).prefix(64))}
}
struct Round {
    let map:RingMap
    let from:Int
    var since:Int
    var code:Contact
}

extension Engine {
    func showRings(_ map:RingMap,_ t:Target,from start:Int=0,notice:String="",replace:Bool=false) {
        let selected=map.batch(start)
        let count=selected.count
        let initial=selected.reduce(0){$0+$1.choices.count}
        let ordinals="\(start+1)–\(start+count) of \(map.spots.count)"
        var rows=[Row]()
        if count>=2,let book=timingBook {
            for (id,protect,rate,title) in [
                ("protect",true,1,"Allow one slip"),("fast",false,1,"Quick"),
                ("slow",true,2,"Slower rings")] {
                let speed=rate==2 ? (settings.step>1600 ? 3:2) : (settings.step>1600 ? 2:1)
                let detail=protect ? "Up to 8 presses":count<=8 ? "3 presses":"Up to 4 presses"
                rows.append(Row(id,title,"circle.dotted",detail:detail){e in
                    guard e.fresh(t) != nil,let c=Contact(book:book,count:count,protect:protect,scale:speed) else{return}
                    e.ringPage(Round(map:map,from:start,since:e.time(),code:c),t)
                })
            }
        } else if count==1 {
            rows.append(Row("only","One marker","scope"){e in e.resolve(selected[0],t)})
        }
        if map.spots.count>64 {
            rows.append(Row("next-rings","Next markers","forward",detail:ordinals){e in
                let next=start+count<map.spots.count ? start+count:0
                e.showRings(map,t,from:next,replace:true)
            })
        }
        rows += [Row("all","List all controls","list.bullet",detail:String(map.all.count)){e in
            e.catalog("Controls",map.all,context:t.app+"."+Area.controls.rawValue,target:t)
        },Row("grid","Point by grid","square.grid.3x3"){e in e.beginPoint()},homeRow(),pauseRow()]
        let intro=count<2 ? "Too few visible controls for timing. Use the list or grid." :
            "Watch one ring. Press each time it closes on its center. Miss a round to stop. Review before acting."
        let title=count==0 ? "No visible markers":"\(count) rings · \(initial) actions"
        var p=ViewPage("rings",title,notice.isEmpty ? intro:notice,rows,target:t)
        p.spots=selected.map{$0.at}
        page(p,replace:replace)
    }

    func ringPage(_ round:Round,_ t:Target,replace:Bool=false) {
        let code=round.code
        let status=code.restarted>0 ? "Same spot, fresh timing. Press as your ring closes." : "Press as your ring closes. Keep watching the same spot."
        var p=ViewPage("contact","Round \(code.taps.count+1)  ·  \(code.left.count) possible",status,[],target:t)
        p.spots=round.map.batch(round.from).map{$0.at}
        p.round=round
        lastFrame=round.since
        clock.stop()
        page(p,replace:replace)
    }

    func abandonContact(_ reason:String){
        guard let round=current.round,let t=context else{return}
        clock.stop()
        stack.removeLast()
        showRings(round.map,t,from:round.from,notice:reason,replace:true)
        status="Stopped. Press to resume."
        display?()
    }

    func contactFrame(_ now:Int){
        guard let r=current.round else{return}
        if now-lastFrame>300 || now-r.since>r.code.limit {
            abandonContact("Round interrupted. Nothing selected. Try again or list all controls.")
            return
        }
        lastFrame=now
        frameDisplay?()
    }
    func contactPress(_ now:Int){
        guard var r=current.round,let t=context,clock.accept(now:now) else{return}
        guard now-lastFrame<=300,port.foregroundID==t.pid else {
            abandonContact("Timing interrupted. No action sent.")
            return
        }
        switch r.code.press(now-r.since) {
        case .more:
            r.since=now
            ringPage(r,t,replace:true)
        case .none where !r.code.protect:
            stack.removeLast()
            clock.start(1,now:time())
            page(ViewPage("retry-ring","No close match","Allow one mistimed press or choose from the full list.",[
                recoveryRow(r,t,exclude:nil),
                allRow(r,t),backRow(),homeRow()
            ],target:t))
        case .none,.interrupted:
            abandonContact("No reliable match. Try slower rings, the list or the grid.")
        case .review(let index):
            guard fresh(t) != nil else{return}
            let hit=r.map.batch(r.from)[index]
            stack.removeLast()
            clock.start(1,now:time())
            ringProposal=(r,index)
            defer {ringProposal=nil}
            resolve(hit,t)
        }
    }
    func allRow(_ r:Round,_ t:Target)->Row {
        Row("list","All controls","list.bullet"){e in
            e.catalog("Controls",r.map.all,context:t.app+"."+Area.controls.rawValue,target:t)
        }
    }
    func recoveryRow(_ r:Round,_ t:Target,exclude:Int?)->Row {
        Row("recover",exclude==nil ? "Allow one slip":"Wrong ring","arrow.uturn.backward",
            detail:"Reuse "+String(r.code.taps.count)+" presses"){e in
            guard e.fresh(t) != nil else{return}
            var repair=r
            repair.since=e.time()
            e.stack.removeLast()
            switch repair.code.reconsider(excluding:exclude) {
            case .more:
                e.ringPage(repair,t)
            case .review(let position):
                e.ringProposal=(repair,position)
                defer {e.ringProposal=nil}
                e.resolve(r.map.batch(r.from)[position],t)
            default:
                e.showRings(r.map,t,from:r.from,notice:"No other match. Try again or open the list.",replace:true)
            }
        }
    }
    func resolve(_ spot:RingMap.Spot,_ t:Target){
        guard fresh(t) != nil else{return}
        if spot.choices.count==1 {
            spot.choices[0].run(self)
        }else{
            catalog("At this ring",spot.choices,context:t.app+"."+Area.controls.rawValue,
                    note:"Multiple actions share the mark. Pick one to review.",target:t)
        }
    }
}
