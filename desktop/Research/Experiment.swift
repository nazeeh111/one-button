import Foundation

struct Generator {
    var state: UInt32 = 709031
    mutating func sample() -> Double {
        state &+= 0x6D2B79F5
        var z=(state ^ (state >> 15)) &* (state | 1)
        z ^= z &+ ((z ^ (z >> 7)) &* (z | 61))
        return Double(z ^ (z >> 14)) / 4294967296.0
    }
    mutating func pick(_ n:Int)->Int { Int(sample()*Double(n)) }
}

struct Stats {
    var ms=0, presses=0, slower=0, faster=0, maxLoss=0, loss=0, maxWait=0
    var changedScreens=0, cases=0
    mutating func add(_ access:Int,_ count:Int,_ base:Int,_ changes:Int) {
        ms+=access+3050
        presses+=count+1
        cases+=1
        slower+=access>base ? 1:0
        faster+=access<base ? 1:0
        loss+=max(0,access-base)
        maxLoss=max(maxLoss,access-base)
        maxWait=max(maxWait,access)
        changedScreens+=changes
    }
    var values:[String] { [cases,ms,presses,faster,slower,loss,maxLoss,maxWait,changedScreens,ms+1000*changedScreens].map(String.init) }
}

extension AccessPlan {
    func changes(_ prior:AccessPlan?)->[Int] {
        var out=[Int]()
        func walk(_ current:AccessPlan,_ previous:AccessPlan?,_ cost:Int){
            if current.isLeaf {out.append(cost);return}
            let differences=previous?.children.map{$0.span} != current.children.map{$0.span}
            for child in current.children {
                let prev=previous?.children.first(where:{$0.span==child.span})
                walk(child,prev,cost+(differences ? 1 : 0))
            }
        }
        walk(self,prior ?? self,0)
        return out
    }
}
@main struct Experiment {
    static func main() throws {
        var rng=Generator()
        let step=1600
        var lines=["n,task,session,method,cases,ms,presses,faster,slower,total_loss,max_loss,max_wait,changed_screens,loaded_ms"]
        var goals=["n,task,session,goals"]
        let methods=["flat","fixed","popular","equal","strict","guided","free"]
        for n in [6,12,20,30,45] {
            let base=AccessPlan.fixed(0..<n), fixed=base.paths(step:step)
            let policies:[PlanPolicy]=[.strict,.guided,.free]
            let solvers=policies.map{AccessSolver(count:n,step:step,policy:$0)}
            for s in solvers { precondition(!s.fallback) }
            let even=solvers[1].plan(Array(repeating:1,count:n)).paths(step:step)
            for task in ["familiar","shift","uniform","surprise"] {
                for session in 0..<24 {
                    var counts=Array(repeating:0,count:n),observed=[Int](),stats=Array(repeating:Stats(),count:methods.count)
                    let hot=rng.pick(n)
                    var prev=[AccessPlan?](repeating:nil,count:3)
                    var lastPopular=[Int]()
                    for t in 0..<80 {
                        let goal:Int
                        switch task {
                        case "uniform": goal=rng.pick(n)
                        case "surprise":
                            let low=counts.min()
                            let cluster=counts.indices.filter{counts[$0]==low}
                            goal=cluster[rng.pick(cluster.count)]
                        default:
                            let favored=task=="shift" && t>=40 ? (hot+n/2)%n : hot
                            goal=rng.sample()<0.8 ? favored : rng.pick(n)
                        }
                        observed.append(goal)
                        let historic=counts.indices.sorted{counts[$0]==counts[$1] ? $0<$1 : counts[$0]>counts[$1]}
                        let ranking=historic.firstIndex(of:goal)!
                        let weights=counts.map{1+8*$0}
                        let direct=fixed[goal]
                        stats[0].add(AccessPlan.selectCost(goal,step),1,direct.ms,0)
                        stats[1].add(direct.ms,direct.presses,direct.ms,0)
                        stats[2].add(AccessPlan.selectCost(ranking,step),1,direct.ms,!lastPopular.isEmpty && historic != lastPopular ? 1:0)
                        stats[3].add(even[goal].ms,even[goal].presses,direct.ms,0)
                        for (j,solver) in solvers.enumerated(){
                            let plan=solver.plan(weights),routes=plan.paths(step:step)
                            let changes=plan.changes(prev[j])[goal]
                            let limit=j==0 ? 0 : j==1 ? step : Int.max/2
                            precondition(routes.count==n && routes.indices.allSatisfy{routes[$0].ms<=fixed[$0].ms+limit})
                            stats[j+4].add(routes[goal].ms,routes[goal].presses,direct.ms,changes)
                            prev[j]=plan
                        }
                        counts[goal]+=1
                        lastPopular=historic
                    }
                    let first=[String(n),task,String(session)]
                    goals.append((first+[observed.map(String.init).joined(separator:" ")]).joined(separator:","))
                    for j in methods.indices {
                        lines.append((first+[methods[j]]+stats[j].values).joined(separator:","))
                    }
                }
            }
            print("Checked every feasible target on \(n) controls")
        }
        for (file,body) in [("performance",lines),("requests",goals)]{
            let path="desktop/Research/"+file+".csv",data=body.joined(separator:"\n")+"\n"
            if CommandLine.arguments.contains("--check"){
                let saved=try String(contentsOfFile:path,encoding:.utf8)
                precondition(data==saved,"Experiment changed: "+file)
            } else {try data.write(toFile:path,atomically:true,encoding:.utf8)}
        }
        print("\(goals.count-1) sessions · \((goals.count-1)*80) decisions · \(methods.count) policies")
    }
}
