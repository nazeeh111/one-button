import Foundation

// Codes are local numbered schedules, independent of the target labels.
// The timing checker can only propose an index into the original snapshot.
struct TimingBook:Decodable {
    let version:Int,spacing:Int,tolerance:Int,lead:Int,tail:Int
    let codes:[[Int]]
    var valid:Bool {
        guard version==1,spacing==440,tolerance==160,lead==1200,tail==2400,codes.count==64 else{return false}
        for (i,c) in codes.enumerated() {
            let p=i%8,q=i/8
            if c.count != 8 || !c.prefix(4).elementsEqual([p,7-p,q,7-q]) || c.contains(where:{!(0...7).contains($0)}) {return false}
        }
        return true
    }
    static func read(_ url:URL?)->Self? {
        guard let url=url,let data=try? Data(contentsOf:url),data.count<16384,
              let book=try? JSONDecoder().decode(Self.self,from:data),book.valid else{return nil}
        return book
    }
}

struct Contact {
    enum Result:Equatable {case more(Int),review(Int),none,interrupted}
    let scale:Int
    private(set) var protect:Bool
    private(set) var schedule:[[Int]]
    private(set) var restarted=0
    let limit:Int,error:Int
    var taps=[Int]()
    var left:[Int]
    var done=false
    var budget:Int {
        if restarted>0,let i=left.first{return schedule[i].count}
        return protect ? 8:4
    }
    init?(book:TimingBook,count:Int,protect:Bool,scale:Int=1){
        guard (2...64).contains(count),(1...3).contains(scale),book.valid else{return nil}
        self.protect=protect;self.scale=scale
        schedule=book.codes.prefix(count).map{row in row.map{(book.lead+book.spacing*$0)*scale}}
        error=book.tolerance*scale
        limit=(book.lead+7*book.spacing+book.tail)*scale
        left=Array(0..<count)
    }

    // The observed offsets must fit a line plus bounded jitter. A triple
    // fails when the middle point differs from linear interpolation by
    // more than twice the envelope. In the plane of offset and slope the
    // constraints are convex strips. Helly's theorem reduces feasibility
    // to triples. An allowed outlier must hit ALL violating triples.
    private func matches(_ index:Int)->Bool {
        let n=taps.count
        if n-restarted<3 {return true}
        let delta=taps.indices.map{taps[$0]-schedule[index][$0]}
        var removable=(1<<n)-1
        for a in restarted..<(n-2) {
            for b in (a+1)..<n-1 {
                for c in (b+1)..<n {
                    let d=delta[a]*(c-b)+delta[c]*(b-a)-delta[b]*(c-a)
                    if abs(d)>2*error*(c-a) {
                        if !protect || restarted>0{return false}
                        removable &= (1<<a)|(1<<b)|(1<<c)
                        if removable==0{return false}
                    }
                }
            }
        }
        return true
    }
    mutating func press(_ ms:Int)->Result {
        guard !done,ms>=0,ms<=limit else {done=true;return .interrupted}
        taps.append(ms)
        return decide()
    }

    // Reconsider all old rivals under a wider model. The original press
    // indices, including a possible error, keep their original times.
    mutating func reconsider(excluding rejected:Int?)->Result {
        guard done,!protect,!taps.isEmpty,taps.count<=4 else{return .interrupted}
        protect=true;done=false
        left=schedule.indices.filter{$0 != rejected}
        let answer=decide()
        guard !done else{return answer}
        restarted=taps.count
        for (rank,index) in left.enumerated() {
            let fresh=Self.repairMarks(left.count,rank,scale:scale)
            schedule[index]=Array(schedule[index].prefix(restarted))+fresh
        }
        return answer
    }

    // Preserve the candidate set, not a clock spanning a review pause.
    // An honest rejection of a wrong Quick answer (or no Quick answer)
    // means the one permitted outlier has already occurred.
    static func repairMarks(_ count:Int,_ rank:Int,scale:Int=1)->[Int] {
        precondition((2...64).contains(count) && (0..<count).contains(rank) && (1...3).contains(scale))
        let waits:[Int]
        if count<=10 {
            let c=330*(2*rank-count+1)
            waits=[max(c,0),max(-c,0),max(c,0)]
        }else{
            let across=Int(ceil(sqrt(Double(count))))
            let down=(count+across-1)/across
            let x=rank%across,y=rank/across
            waits=[x,across-1-x,y,down-1-y].map{$0*440}
        }
        return waits.map{(1200+$0)*scale}
    }

    private mutating func decide()->Result {
        let kept=left.filter{matches($0)}
        left=kept
        if left.count==1 {done=true;return .review(left[0])}
        if left.isEmpty || taps.count>=budget {done=true;return .none}
        return .more(left.count)
    }
}
