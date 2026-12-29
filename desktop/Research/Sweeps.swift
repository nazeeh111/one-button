import Foundation

// See SWEEP-PLAN.md. Intentionally separate from app input or settings.
private struct Uniform {
    var state:UInt32=571240
    mutating func next()->Double {
        state &+= 0x6D2B79F5
        var z=(state ^ (state >> 15)) &* (state | 1)
        z ^= z &+ ((z ^ (z >> 7)) &* (z | 61))
        return Double(z ^ (z >> 14))/4294967296
    }
}
private let box=Box(0,0,1512,982)
private let travel=4800
private let trials=2048

private enum Method:String,CaseIterable {
    case direct,calibrated,fixed,opposite,pairs,balanced
    var needed:Int {
        switch self {case .opposite:return 3;case .pairs,.balanced:return 4;default:return 2}
    }
    func estimate(_ taps:[Int],_ mean:Int,_ drift:Bool)->Point {
        switch self {
        case .balanced:return Aim.decodePairs(box,travel,taps)!.point
        case .opposite:return Aim.decode(box,travel,Array(taps.prefix(3)))!.point
        case .pairs:
            return Aim.project(box,travel,x:Double(taps[0]-taps[2]+travel)/2,y:Double(taps[1]-taps[3]+travel)/2)
        default:
            let correction=self == .direct ? 0:self == .fixed ? 250:mean
            return Aim.project(box,travel,x:Double(taps[0]-correction),y:Double(taps[1]-correction-(self == .calibrated && drift ? 80:0)))
        }
    }
}
private struct Score {
    var ms=0,presses=0
    var errors=[Int]()
    mutating func add(_ target:Point,_ times:[Int],_ method:Method,_ mean:Int,_ missing:Int,_ drift:Bool) {
        for i in 0..<method.needed {
            if i==missing {
                ms+=Aim.lead+travel+Aim.tail
                return
            }
            presses+=1
            ms+=Aim.lead+times[i]
        }
        let guess=method.estimate(times,mean,drift)
        errors.append(max(abs(target.x-guess.x),abs(target.y-guess.y)))
    }
    var values:[String] {
        let hits=[0,4,16,32].map{width in errors.filter{$0<=width}.count}
        let p95=errors.isEmpty ? "" : String(errors.sorted()[Int(ceil(0.95*Double(errors.count)))-1])
        let prefix=[trials,trials-errors.count]+hits+[errors.reduce(0,+)]
        return prefix.map(String.init)+[p95,String(presses),String(ms)]
    }
}
@main struct SweepStudy {
    static func main() throws {
        var rng=Uniform()
        let followup=CommandLine.arguments.contains("--paired")
        let methods:[Method]=followup ? [.balanced]:[.direct,.calibrated,.fixed,.opposite,.pairs]
        var rows=["delay,noise,profile,method,trials,rejected,exact,within4,within16,within32,error_sum,p95,presses,ms"]
        for delay in [0,250,500] {
            for noise in [0,30,100,250] {
                for profile in ["steady","shift","drift","miss"] {
                    var records=Array(repeating:Score(),count:methods.count)
                    for _ in 0..<trials {
                        let target=Point(Int(rng.next()*Double(box.w)),Int(rng.next()*Double(box.h)))
                        let shift=400*rng.next()-200
                        let missing=Int(4*rng.next())
                        let tx=Double(target.x*travel)/Double(box.w-1)
                        let ty=Double(target.y*travel)/Double(box.h-1)
                        let ideal=followup ? [tx,Double(travel)-tx,ty,Double(travel)-ty] : [tx,ty,Double(travel)-tx,Double(travel)-ty]
                        var times=[Int]()
                        for i in 0..<4 {
                            let jitter=(2*rng.next()-1)*Double(noise)
                            let delta=profile=="shift" ? shift:profile=="drift" ? Double(80*i):0
                            let t=Aim.nearest(ideal[i]+Double(delay)+delta+jitter)
                            precondition((-Aim.lead...travel+Aim.tail).contains(t))
                            times.append(t)
                        }
                        for (i,method) in methods.enumerated() {
                            records[i].add(target,times,method,delay,profile=="miss" ? missing:-1,profile=="drift")
                        }
                    }
                    for (i,m) in methods.enumerated() {
                        let prefix=[String(delay),String(noise),profile,m.rawValue]
                        rows.append((prefix+records[i].values).joined(separator:","))
                    }
                }
            }
        }
        let file=followup ? "desktop/Research/paired.csv":"desktop/Research/pointing.csv"
        let expected=rows.joined(separator:"\n")+"\n"
        if CommandLine.arguments.contains("--check") {
            let saved=try String(contentsOfFile:file,encoding:.utf8)
            precondition(expected==saved,"Sweep experiment changed")
        } else {
            try expected.write(toFile:file,atomically:true,encoding:.utf8)
        }
        print("98,304 shared synthetic targets. 48 conditions, \(rows.count-1) summaries.")
    }
}
