import Foundation

// Enumerate all shallow compositions without using the production DAG.
// For six through nine items each branch has at most one group level.
private func brute(_ weights:[Int],_ allowance:Int,_ step:Int)->Int {
    let n=weights.count
    let cost=(0..<5).map{ j in j==0 ? (step+650)/2 : j*step+step/2+650 }
    var best=Int.max
    func times(_ sizes:[Int])->[Int] {
        var out=[Int]()
        for (i,size) in sizes.enumerated(){
            for j in 0..<size {out.append(cost[i]+(size==1 ? 0:cost[j]))}
        }
        return out
    }
    let limits=times((0..<5).map{i in n/5+(i<n%5 ? 1:0)}).map{$0+allowance}
    func next(_ sizes:[Int],_ left:Int){
        if left==0 {
            if sizes.count<2{return}
            let elapsed=times(sizes)
            if zip(elapsed,limits).allSatisfy({$0<=$1}){
                best=min(best,zip(weights,elapsed).reduce(0){$0+$1.0*$1.1})
            }
            return
        }
        if sizes.count==5 {return}
        for j in 1...min(5,left) {next(sizes+[j],left-j)}
    }
    next([],n)
    return best
}
func testPlanner(){
    var cases=0
    for step in SwitchClock.speeds {
        for n in 6...9 {
            for policy:PlanPolicy in [.strict,.guided,.free] {
                let solver=AccessSolver(count:n,step:step,policy:policy)
                for t in 0...10 {
                    let weights=(0..<n).map{ j in (j+t*17)*(t+3)%41+1 }
                    let plan=solver.plan(weights)
                    let expected=brute(weights,policy == .strict ? 0:policy == .guided ? step:1_000_000,step)
                    let cost=zip(plan.paths(step:step),weights).reduce(0){$0+$1.0.ms*$1.1}
                    verify(expected==cost,"exact shallow optimum \(n) \(step)")
                    cases+=1
                }
            }
        }
        for n in [1,3,5,6,10,12,15,20,25,26,30,36,40,45,46,100,180,500] {
            let baseline=AccessPlan.fixed(0..<n)
            let fixed=baseline.paths(step:step)
            let weights=(0..<n).map{$0==n-1 ? 600:1}
            for mode:PlanPolicy in [.regular,.strict,.guided] {
                let s=AccessSolver(count:n,step:step,policy:mode)
                let p=s.plan(weights)
                verify(p.span==0..<n && p.paths(step:step).count==n,"plan coverage")
                if mode == .regular || n>45 || n<=1 {verify(p==baseline,"safe fallback")}
                let earliest=p.earliestQuickSlot(step:step,extra:650,policy:mode)
                if n>1 {
                    let measured=p.paths(step:step)
                    let safe=(1...p.children.count).filter{ slot in
                        measured.indices.allSatisfy{i in
                            let delayed=p.path(to:i).first!>=slot ? step:0
                            return measured[i].ms+delayed<=fixed[i].ms+(mode == .guided ? step:0)
                        }
                    }
                    verify(earliest==safe.first && earliest != nil,"shared timing allowance")
                }else{verify(earliest==nil,"no shortcut on a single leaf")}
                for (i,route) in p.paths(step:step).enumerated(){
                    verify(route.ms<=fixed[i].ms+(mode == .guided ? step:0),"individual cap")
                    let path=p.path(to:i)
                    verify(path.count==route.presses && path.allSatisfy{(0...4).contains($0)},"feasible path")
                }
            }
        }
    }
    for n in [6,12,20,30,45] {
        let keys=(0..<n).map{String($0)}
        let memory=PlanMemory()
        let s=AccessSolver(count:n,step:1600,policy:.guided)
        var w=Array(repeating:1,count:n)
        for i in 0..<80 {
            let plan=memory.layout(context:"test",keys:keys,step:1600,extra:650)
            verify(plan==s.plan(w),"app and experiment weights at \(i)")
            let goal=i<70 ? n-1:i%n
            memory.note(context:"test",key:keys[goal])
            w[goal]+=8
        }
    }
    print("Planner · \(cases) exhaustive comparisons, all nine paces, 400 history replays")
}
