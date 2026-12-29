import Foundation

// A short-lived mapping, never a timer-driven loop. This state is never
// serialized, learned or suggested. Each request needs its own press.
struct LiveKey {
    static let allowed=["Up","Down","Left","Right","Page up","Page down"]
    static let budget=60
    static let lifetime=120000
    let key:Stroke
    let target:Target
    let start:Int
    let timeout:Int
    var last:Int
    var sent=0
    var expires:Int {min(last+timeout,start+Self.lifetime)}
    func permits(_ now:Int)->Bool {now>=last && now<expires && sent<Self.budget}
    static func canOffer(_ key:Stroke,_ t:Target)->Bool {
        key.mods.isEmpty && allowed.contains(key.key) && !t.secure && t.window != "none" && t.focus != "none"
    }
}

extension Engine {
    func offerLiveKey(_ k:Stroke,_ target:Target){
        guard LiveKey.canOffer(k,target),recording==nil,guided==nil,fresh(target) != nil else{return}
        let actions=[backRow("Cancel")]+[8,25].map{seconds in
            Row("live-\(seconds)","Connect "+k.label,"keyboard",detail:"After \(seconds) s idle, end"){e in
                e.armLiveKey(k,target,seconds:seconds)
            }
        }
        let note="Every press sends "+k.label+" here. Check what it does. Ends after inactivity, 60 keys or two minutes."
        var p=ViewPage("offer-live","Live key in "+target.headline+"?",note,actions+[homeRow()],target:target)
        p.isReview=true
        page(p)
    }
    func armLiveKey(_ k:Stroke,_ t:Target,seconds:Int){
        guard current.id=="offer-live",context==t,[8,25].contains(seconds),
              LiveKey.canOffer(k,t),guided==nil,recording==nil,fresh(t) != nil else{return}
        let now=time()
        clock.stop()
        next.observe(nil)
        showLiveKey(LiveKey(key:k,target:t,start:now,timeout:seconds*1000,last:now),root:true)
    }
    func showLiveKey(_ key:LiveKey,root:Bool=false){
        let title="Live · "+key.key.label+" in "+key.target.headline
        let note="Each "+hotName+" press sends "+key.key.label+". Wait \(key.timeout/1000) seconds to end. \(key.sent) of \(LiveKey.budget) keys requested."
        var p=ViewPage("live",title,note,[Row("stop-live","End live key","stop.fill"){e in e.endLiveKey()}],target:key.target)
        p.live=key
        status=hotName+" sends "+key.key.label
        page(p,replace:!root,root:root)
    }
    func endLiveKey(_ why:String="Live key ended. Press to start scanning."){
        clock.stop()
        isWorking=false
        home(why)
    }
    func liveFrame(_ now:Int){
        guard let key=current.live else{return}
        if !key.permits(now) {endLiveKey();return}
        if !isWorking {
            let remaining=(key.expires-now+999)/1000
            let label=hotName+" sends "+key.key.label+"  ·  \(remaining) s left"
            if status != label {status=label;display?()}
        }
    }
    func livePulse(_ key:LiveKey){
        let now=time()
        guard clock.accept(now:now) else{return}
        guard key.permits(now) else{endLiveKey();return}
        guard LiveKey.canOffer(key.key,key.target),fresh(key.target) != nil else{return}
        guard key.permits(time()) else{endLiveKey();return}
        isWorking=true
        let version=ticket
        port.act(.key(key.key),at:key.target){ [weak self] response in
            guard let e=self,e.isWorking,e.ticket==version,e.current.id=="live" else{return}
            e.isWorking=false;e.lastAction=response
            guard response.accepted else {e.endLiveKey("Live key stopped. "+response.message);return}
            var changed=key
            changed.sent+=1
            changed.last=now
            guard changed.permits(e.time()),e.port.trusted,e.port.foregroundID==key.target.pid else{
                e.endLiveKey("Live key ended after \(changed.sent) requests. Check the app.");return
            }
            e.showLiveKey(changed)
        }
    }
}
