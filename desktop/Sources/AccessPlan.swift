import Foundation

// A stable alphabetic tree. The first 1–5 entries are selectable children.
// Recovery controls always follow them. Store ranges so the UI can explain
// exactly which controls would be visible on the next page.
struct AccessPlan: Equatable {
    let span: Range<Int>
    let children: [AccessPlan]
    static func leaf(_ i: Int) -> Self { .init(span:i..<(i+1),children:[]) }
    var isLeaf: Bool { children.isEmpty && span.count==1 }
    static func fixed(_ range:Range<Int>)->Self {
        if range.count<=1 { return .init(span:range,children:[]) }
        let count=min(5,range.count)
        let lo=range.lowerBound
        let starts=(0...count).map{ lo+$0*(range.count/count)+min($0,range.count%count) }
        return .init(span:range,children:(0..<count).map { fixed(starts[$0]..<starts[$0+1]) })
    }
    static func selectCost(_ slot:Int,_ step:Int,_ extra:Int=650)->Int {
        (slot*step) + (slot==0 ? (step+extra)/2 : step/2+extra)
    }
    func paths(step:Int,extra:Int=650)->[(ms:Int,presses:Int)] {
        var output=[(Int,Int)]()
        func walk(_ plan:Self,_ cost:Int,_ count:Int) {
            if plan.isLeaf {
                output.append(count==0 ? (Self.selectCost(0,step,extra),1) : (cost,count))
            }
            for (j,p) in plan.children.enumerated() { walk(p,cost+Self.selectCost(j,step,extra),count+1) }
        }
        walk(self,0,0)
        return output
    }
    func path(to index:Int)->[Int] {
        guard span.contains(index) else {return []}
        if isLeaf {return [0]}
        var result=[Int]()
        var here=self
        while !here.isLeaf {
            guard let n=here.children.firstIndex(where:{$0.span.contains(index)}) else {return []}
            result.append(n)
            here=here.children[n]
        }
        return result
    }
    // A copy at slot s delays exactly those ordinary paths with first
    // child >= s. Protect every child containing any exhausted budget.
    func earliestQuickSlot(step:Int,extra:Int,policy:PlanPolicy)->Int? {
        guard !children.isEmpty,span.lowerBound==0,step>0 else{return nil}
        let allowance=policy == .guided ? step:0
        let reference=Self.fixed(span).paths(step:step,extra:extra)
        let times=paths(step:step,extra:extra)
        guard times.count==reference.count else{return nil}
        var slot=1
        for (j,group) in children.enumerated() {
            for i in group.span {
                guard times.indices.contains(i) else{return nil}
                let left=reference[i].ms+allowance-times[i].ms
                if left<0 {return nil}
                if left<step {slot=max(slot,j+1)}
            }
        }
        return slot
    }
    var fingerprint: String { isLeaf ? String(span.lowerBound) : "["+children.map{$0.fingerprint}.joined(separator:",")+"]" }
}

enum PlanPolicy: String, CaseIterable {
    case regular="Fixed groups", strict="No added time", guided="Guided groups", free="Unbounded"
}

// Compile once per shape. A state means "remaining siblings covering [l,r),
// next position slot, levels left, time already spent before this page".
// For each feasible prefix, keep its transition to a child and optional
// suffix. Any root-to-leaf path already satisfies that leaf's budget.
// The weight-dependent evaluation is only a shortest-path pass over the DAG.
final class AccessSolver {
    private struct State:Hashable {
        let l:Int,r:Int,slot:Int,levels:Int,spent:Int
    }
    private struct Edge {
        let cut:Int,child:Int,tail:Int
    }
    private struct Group {
        let start:Int,end:Int,l:Int,r:Int,price:Int
    }
    private var edges=[Edge](), groups=[Group](),memo=[State:Int]()
    private let maxEdges=480_000
    private var over=false
    private let prices:[Int],budgets:[Int]
    private let n:Int
    private let baseline:AccessPlan
    private var root = -1
    var complexity:Int { edges.count }
    var fallback:Bool {over || root<0}
    var nodes:Int { groups.count }
    init(count:Int,step:Int,extra:Int=650,policy:PlanPolicy){
        n=count
        baseline=AccessPlan.fixed(0..<max(0,count))
        prices=(0..<5).map{AccessPlan.selectCost($0,step,extra)}
        let limit=policy == .free ? 1_000_000 : (policy == .guided ? step : 0)
        budgets=baseline.paths(step:step,extra:extra).map{$0.ms + limit}
        groups.append(Group(start:0,end:0,l:0,r:0,price:0))
        guard count>1, count<=45, step>0, extra>=0, policy != .regular else{return}
        let depth=count<=5 ? 1 : count<=25 ? 2 : 3
        root=compile(State(l:0,r:count,slot:0,levels:depth,spent:0))
        memo.removeAll(keepingCapacity:false)
        if over { edges.removeAll(); groups.removeAll(); root = -1 }
    }
    private func compile(_ s:State)->Int {
        guard !over else{return -1}
        if let cached=memo[s]{return cached}
        let childCap=s.levels==1 ? 1 : s.levels==2 ? 5 : 25
        let low=max(s.l+1,s.r-(4-s.slot)*childCap)
        let high=min(s.r-(s.slot==0 ? 1 : 0),s.l+childCap)
        let price=prices[s.slot]
        let spent=s.spent+price
        if low>high || spent>budgets[s.l] { memo[s] = -1;return -1 }
        var candidates=[Edge]()
        for cut in low...high {
            let child = (cut==s.l+1) ? 0 : compile(State(l:s.l,r:cut,slot:0,levels:s.levels-1,spent:spent))
            if child<0 {continue}
            let tail = cut==s.r ? 0 : compile(State(l:cut,r:s.r,slot:s.slot+1,levels:s.levels,spent:s.spent))
            if tail>=0 { candidates.append(Edge(cut:cut,child:child,tail:tail)) }
        }
        if candidates.isEmpty {memo[s] = -1;return -1}
        if edges.count+candidates.count>maxEdges {over=true;return -1}
        let start=edges.count
        edges.append(contentsOf:candidates)
        let index=groups.count
        groups.append(Group(start:start,end:edges.count,l:s.l,r:s.r,price:price))
        memo[s]=index
        return index
    }

    func plan(_ weights:[Int])->AccessPlan {
        guard root>0,!over,weights.count==n,weights.allSatisfy({(1...1000000).contains($0)}) else {return baseline}
        var prefix=[0]
        for w in weights {prefix.append(prefix.last!+w)}
        var costs=[Int](repeating:0,count:groups.count)
        var picks=[Int](repeating:0,count:groups.count)
        for j in 1..<groups.count {
            let group=groups[j]
            var best=Int.max,edgeIndex=group.start
            for i in group.start..<group.end {
                let e=edges[i]
                let cost=group.price*(prefix[e.cut]-prefix[group.l])+costs[e.child]+costs[e.tail]
                if cost<best {best=cost;edgeIndex=i}
            }
            costs[j]=best; picks[j]=edgeIndex
        }
        func build(_ start:Int)->AccessPlan {
            let range=groups[start].l..<groups[start].r
            var j=start
            var children=[AccessPlan]()
            while j != 0 {
                let e=edges[picks[j]]
                children.append(e.child==0 ? .leaf(groups[j].l) : build(e.child))
                j=e.tail
            }
            return AccessPlan(span:range,children:children)
        }
        return build(root)
    }
}

final class PlanMemory {
    // Counts are integers indexed by locally opaque host identifiers.
    // No control names, document text or addresses are persisted.
    private var visits=[String:[String:Int]]()
    private var solver:AccessSolver?
    private var shape=""
    var policy=PlanPolicy.guided
    func forget(){visits.removeAll();solver=nil;shape=""}
    func note(context:String, key:String?) {
        guard policy != .regular, let key=key,!key.isEmpty else{return}
        if visits.count>=24 && visits[context]==nil {visits.removeAll()}
        var v=visits[context] ?? [:]
        if v.count>=480 && v[key]==nil { v=[:] }
        if (v[key] ?? 0)>=1000 { v=v.mapValues{$0/2} }
        v[key,default:0]+=1
        visits[context]=v
    }
    func layout(context:String, keys:[String?], step:Int,extra:Int)->AccessPlan {
        let n=keys.count
        if policy == .regular || n<6 || n>45 { return .fixed(0..<n) }
        let id="\(n)/\(step)/\(extra)/\(policy.rawValue)"
        if id != shape {
            solver=AccessSolver(count:n,step:step,extra:extra,policy:policy)
            shape=id
        }
        let weights=keys.map { k in 1 + 8*(k.flatMap{visits[context]?[$0]} ?? 0) }
        return solver?.plan(weights) ?? .fixed(0..<n)
    }
}
