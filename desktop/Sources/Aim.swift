import Foundation

// All elapsed times here are measured relative to the line starting to move.
// A negative measurement is possible during the lead-in. A count of zero
// is a valid measurement. A missed press never becomes one.
struct Aim: Equatable {
    static let lead=1000, tail=2000
    struct Estimate:Equatable {
        let point:Point
        let delay:Double
    }
    let region:Box
    let duration:Int
    let since:Int
    let taps:[Int]
    var phase:Int {taps.count}
    var title:String {["Right","Down","Left"][phase]}
    var vertical:Bool {phase != 1}
    func elapsed(_ now:Int)->Int {now-since-Self.lead}
    func expired(_ now:Int)->Bool {elapsed(now)>duration+Self.tail}
    func line(_ now:Int)->Int {
        let lo=vertical ? region.x:region.y
        let length=(vertical ? region.w:region.h)-1
        let t=max(0,min(duration,elapsed(now)))
        let progress=Double(phase==2 ? duration-t:t)/Double(duration)
        return lo+Self.nearest(progress*Double(length))
    }
    func next(_ now:Int)->Self {
        Self(region:region,duration:duration,since:now,taps:taps+[elapsed(now)])
    }
    static func nearest(_ value:Double)->Int {Int(floor(value+0.5))}
    static func project(_ box:Box,_ duration:Int,x:Double,y:Double)->Point {
        func axis(_ value:Double,_ extent:Int)->Int{
            let scale=Double(extent-1)/Double(duration)
            return max(0,min(extent-1,nearest(value*scale)))
        }
        return Point(box.x+axis(x,box.w),box.y+axis(y,box.h))
    }
    static func decode(_ box:Box,_ duration:Int,_ taps:[Int])->Estimate? {
        guard box.valid,(1...120000).contains(duration),taps.count==3,
              taps.allSatisfy({(-lead...duration+tail).contains($0)}) else{return nil}
        let offset=Double(taps[0]+taps[2]-duration)/2
        let p=project(box,duration,x:Double(taps[0])-offset,y:Double(taps[1])-offset)
        return Estimate(point:p,delay:offset)
    }
    static func smaller(_ r:Box,at point:Point)->Box {
        func origin(_ v:Int,_ lo:Int,_ span:Int,_ reduced:Int)->Int {
            min(lo+span-reduced,max(lo,v-reduced/2))
        }
        let w=max(1,(r.w+3)/4),h=max(1,(r.h+3)/4)
        return Box(origin(point.x,r.x,r.w,w),origin(point.y,r.y,r.h,h),w,h)
    }
}
