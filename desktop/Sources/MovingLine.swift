import Foundation

extension Engine {
    func aim(from:Point?=nil) {
        guard let t=fresh(context) else{return}
        guard !t.secure else{invalidate("Protected field. Leave the field first.");return}
        if t.displays.count==1,let screen=t.displays.first {
            lineOptions(screen.bounds,t,from:from)
            return
        }
        let options=t.displays.map { d in
            Row("screen-\(d.id)",d.title,"display",marker:d.bounds){e in
                e.lineOptions(d.bounds,t,from:from)
            }
        }
        catalog("Which display?",options,context:"displays",target:t)
    }
    func lineOptions(_ rect:Box,_ t:Target,from:Point?=nil,replace:Bool=false,notice:String="") {
        let normal=max(3600,min(24000,clock.step*3))
        let slow=min(48000,normal*2)
        let modes=[("balanced","Four passes",normal,true),("start-lines","Three passes",normal,false),
                   ("slow-pairs","Slower four",slow,true),("slow-lines","Slower three",slow,false)]
        let choices=modes.map {id,name,n,pairs in
            Row(id,name,"scope",detail:String(format:"%.1f s per pass",Double(n)/1000)){e in
                guard e.fresh(t) != nil else{return}
                e.showPass(Aim(region:rect,duration:n,since:e.time(),taps:[],balanced:pairs),t,from:from)
            }
        }
        let message=notice.isEmpty ? "Press as each line crosses your spot. Four passes allow your timing to change. Three are faster." : notice
        var p=ViewPage("line-setup",from==nil ? "Point by line":"Drag destination",message,choices+[
            Row("use-grid","Use the grid","square.grid.3x3"){e in e.grid(rect,target:t,from:from)},
            backRow(),homeRow()
        ],target:t)
        p.frameGuide=rect
        p.from=from
        page(p,replace:replace)
    }
    func showPass(_ pass:Aim,_ t:Target,from:Point?,replace:Bool=false) {
        let message="Press when the line reaches your spot. Wait for it to finish to stop."
        var p=ViewPage("line","\(pass.phase+1) of \(pass.passes)  ·  "+pass.title,message,[],target:t)
        p.sweep=pass
        p.frameGuide=pass.region
        p.from=from
        lastFrame=pass.since
        clock.stop()
        page(p,replace:replace)
    }
    func abandonLine(_ reason:String){
        guard let pass=current.sweep,let target=context else{return}
        let prior=current.from
        clock.stop()
        stack.removeLast()
        lineOptions(pass.region,target,from:prior,replace:true,notice:reason)
        status="Stopped. Press to start scanning."
        display?()
    }
    func lineFrame(_ moment:Int) {
        guard let pass=current.sweep else{return}
        if moment-lastFrame>300 || pass.expired(moment) {
            abandonLine("The pass ended. Nothing was selected. Try again or use the grid.")
            return
        }
        lastFrame=moment
        frameDisplay?()
    }
    func linePress(_ pass:Aim,_ now:Int) {
        guard clock.accept(now:now) else{return}
        guard now>=pass.since,now-lastFrame<=300,!pass.expired(now) else{
            abandonLine("Timing interrupted. Nothing was selected.")
            return
        }
        guard let t=context else {invalidate("No destination.");return}
        let next=pass.next(now)
        let prior=current.from
        if next.phase<next.passes {
            showPass(next,t,from:prior,replace:true)
            return
        }
        let decode=next.balanced ? Aim.decodePairs:Aim.decode
        guard let guess=decode(next.region,next.duration,next.taps) else{
            abandonLine("Could not estimate a point. Try again or use the grid.")
            return
        }
        guard fresh(t) != nil else{return}
        stack.removeLast()
        clock.start(1,now:time())
        let point=guess.point
        var rows=[
            Row("use","Use this point","scope",detail:point.label){e in
                e.pointOptions(point,target:t,from:prior)
            }
        ]
        let smaller=Aim.smaller(next.region,at:point)
        if smaller != next.region {
            rows.append(Row("zoom","Aim closer","plus.magnifyingglass"){e in
                e.lineOptions(smaller,t,from:prior)
            })
        }
        rows.append(Row("adjust","Grid near mark","square.grid.3x3"){e in
            e.grid(smaller,target:t,from:prior)
        })
        rows.append(Row("again","Try again","arrow.clockwise"){e in
            guard e.fresh(t) != nil else{return}
            e.stack.removeLast()
            e.showPass(Aim(region:next.region,duration:next.duration,since:e.time(),taps:[],balanced:next.balanced),t,from:prior)
        })
        rows += [backRow(),homeRow(),pauseRow()]
        let lead="Check the cross. Estimated timing offset \(Aim.nearest(guess.delay)) ms. No pointer action yet."
        var p=ViewPage("mark",prior==nil ? "Where you pointed":"Check drag destination",lead,rows,target:t)
        p.aim=point;p.from=prior;p.frameGuide=smaller
        page(p)
    }
}
