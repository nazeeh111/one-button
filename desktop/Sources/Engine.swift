import Foundation

struct Row {
    let id:String
    let title:String
    let symbol:String
    let detail:String
    var marker:Box?
    var cell:Box?
    var key:String?
    var preview:String?
    var messagePreview:String?
    let run:(Engine)->Void
    init(_ id:String,_ title:String,_ symbol:String="chevron.right",detail:String="",marker:Box?=nil,cell:Box?=nil,key:String?=nil,_ run:@escaping (Engine)->Void) {
        self.id=id;self.title=title;self.symbol=symbol;self.detail=detail;self.marker=marker;self.cell=cell;self.key=key;self.run=run
    }
}

struct ViewPage {
    let id:String
    let title:String
    let note:String
    var rows:[Row]
    var region:Box?
    var spots=[Point]()
    var round:Round?
    var live:LiveKey?
    var sweep:Aim?
    var frameGuide:Box?
    var aim:Point?
    var from:Point?
    var draft:String?
    var emphasis:String?
    var isReview=false
    var largeMessage=false
    var messageText:String?
    var messageLabel="Working draft"
    var target:Target?
    init(_ id:String,_ title:String,_ note:String,_ rows:[Row],target:Target?=nil) {
        self.id=id;self.title=title;self.note=note;self.rows=rows;self.target=target
    }
}

enum LocalOperation {
    case begin(String)
    case settings
    case practice
    case setup
    case quit
    case minimize
    case studio
    case workshop
    case rewrite
    case demo
}

final class Engine {
    let port:DesktopPort
    let profile:Profile
    let model:CompletionModel?
    var timingBook:TimingBook?
    var ringProposal:(round:Round,choice:Int)?
    var clock=SwitchClock()
    var memory=PlanMemory()
    var next=NextAction()
    var action:((LocalOperation)->Void)?
    var display:(()->Void)?
    var frameDisplay:(()->Void)?
    var lastFrame=0
    var stack=[ViewPage]()
    var status=""
    var ticket=0
    var paused=true
    private var missedScan:Int?
    private var resumeSpeed:Int?
    var isWorking=false
    var time:()->Int={Int(ProcessInfo.processInfo.systemUptime*1000)}
    var lastAction:Receipt?
    var binding=""
    var lastApp:String?
    var recording:[Cue]?
    var guided:(route:Route,index:Int)?
    var previousText:(text:String,forTarget:Target)?
    var wordStorage:(()->RewriteShelf?)?
    var activeWords:RewriteShelf?
    var speakMessage:((String,@escaping (Bool)->Void)->Void)?
    var stopMessage:(()->Void)?
    var voiceReturn:((Bool)->Void)?
    var rewriteRuntime:RewriteRuntime?
    var rewriteShelf:RewriteShelf?
    var rewriteSelection:Selection?
    var toolShelf:String?
    var quickHistory:String?
    var toolsOpen=false
    var recovery:Recovery?
    var draft=""
    var draftHistory=[String]()
    var upper=false
    var draftAnchor:Target?
    var routeStart=false
    var isPracticing:Bool {port.practice}
    var current:ViewPage {stack.last ?? ViewPage("idle","One Button","",[])}
    var context:Target? {current.target}
    var title:String {current.title}
    var shown:[Row] { current.rows }
    var lit:Row? {clock.active && current.rows.indices.contains(clock.index) ? current.rows[clock.index] : nil}
    var settings:Preferences { profile.settings }
    var moving:Bool {clock.active}
    var hotName:String {binding.isEmpty ? "Space" : binding}
    init(port:DesktopPort,profile:Profile=Profile(at:nil),model:CompletionModel?=nil) {
        self.port=port; self.profile=profile; self.model=model
        loadSettings()
    }
    // Session-only recovery. Switching modes suspends a draft, but a
    // pending approval is never carried to another app or engine.
    struct Session {
        let text:String
        let history:[String]
        let target:Target?
        let previous:(text:String,forTarget:Target)?
        let teaching:[Cue]?
        let upper:Bool
    }
    var session:Session {
        Session(text:draft,history:draftHistory,target:draftAnchor,previous:previousText,teaching:recording ?? suspendedTeaching,upper:upper)
    }
    func resume(_ saved:Session?) {
        guard let saved=saved else{return}
        draft=saved.text
        draftHistory=saved.history
        draftAnchor=saved.target
        previousText=saved.previous
        // Teaching resumes only after an explicit choice in My routes.
        suspendedTeaching=saved.teaching
        upper=saved.upper
    }
    var suspendedTeaching:[Cue]?
    func loadSettings(){
        clock.step=settings.step
        clock.boundary=settings.late
        clock.guardMS=settings.debounce
        memory.policy=settings.learning ? (PlanPolicy(rawValue:settings.mode) ?? .regular) : .regular
    }
    func page(_ p:ViewPage,replace:Bool=false,root:Bool=false){
        if root { stack.removeAll() }
        if replace && !stack.isEmpty {stack.removeLast()}
        stack.append(p)
        ticket+=1
        if clock.active {clock.start(p.rows.count,now:time())}
        display?()
    }
    func pop(){
        guard stack.count>1 else {home();return}
        if ["home","routes"].contains(stack[stack.count-2].id){routeStart=false}
        stack.removeLast()
        ticket+=1
        if clock.active {clock.start(shown.count,now:time())}
        display?()
    }
    func backRow(_ label:String="Back")->Row { Row("back",label,"arrow.left"){e in e.pop()} }
    func homeRow()->Row {Row("home","Home","house"){e in e.home()} }
    func pauseRow()->Row {Row("rest","Rest","pause.fill"){e in e.rest()} }
    func rest(_ message:String="Resting. Press once to resume."){
        if voiceReturn != nil {finishVoice(false);return}
        if current.live != nil {endLiveKey("Paused. Live key released.");return}
        if current.sweep != nil {abandonLine("Paused. No pointer action was sent.")}
        if current.round != nil {abandonContact("Paused. No action was sent.")}
        paused=true
        clock.stop()
        status=message
        display?()
    }
    func invalidate(_ note:String) {
        isWorking=false
        guided=nil
        next.observe(nil)
        clock.stop()
        home(note)
    }
    func tick(){
        if current.live != nil {liveFrame(time());return}
        if current.sweep != nil {lineFrame(time());return}
        if current.round != nil {contactFrame(time());return}
        if clock.tick(time()) {
            if !clock.active {
                paused=true;missedScan=ticket
                status="Resting. Press once for slower choices. Nothing selected."
            }
            display?()
        }
    }
    func release(){clock.release()}
    func pulse(){
        guard !isWorking else{return}
        if voiceReturn != nil {if clock.accept(now:time()){finishVoice(false)};return}
        if let key=current.live {livePulse(key);return}
        if let pass=current.sweep {linePress(pass,time());return}
        if current.round != nil {contactPress(time());return}
        let result=clock.press(shown.count,now:time(),checking:current.id=="late")
        switch result {
        case .ignored:break
        case .wake:
            paused=false;status=""
            if missedScan==ticket && (resumeSpeed==nil || current.id=="resume-scan") {
                missedScan=nil
                offerTime()
            }else{display?()}
        case .pick(let i):select(i)
        case let .check(a,b):
            let choices=[shown[a],shown[b]]
            var p=ViewPage("late","Which one?","The highlight just moved. Choose the earlier or current item.",[],target:context)
            p.rows=choices.enumerated().map{(i,v) in
                Row("late-\(i)",v.title,v.symbol,detail:i==0 ? "Earlier":"Current",marker:v.marker,cell:v.cell){e in
                    e.stack.removeLast()
                    v.run(e)
                }
            } + [backRow("Neither")]
            p.region=current.region;p.aim=current.aim;p.from=current.from
            page(p)
        }
    }
    // A missed scan is not an answer. Start a separate, slower menu on the
    // next edge. All of these changes are temporary and the draft stays put.
    private func offerTime(){
        let returning=current.id=="resume-scan"
        if !returning {resumeSpeed=clock.step}
        let prior=resumeSpeed ?? settings.step
        let slower=SwitchClock.speeds.first(where:{$0>=4500 && $0>clock.step}) ?? 12000
        clock.step=returning ? slower:max(prior,4500)
        let nextSpeed=max(slower,clock.step)
        let time=String(format:"%.1f seconds",Double(nextSpeed)/1000)
        let same=Row("continue-here","Continue here","play"){e in
            e.clock.step=prior;e.resumeSpeed=nil;e.pop()
        }
        var rows=[same]
        if nextSpeed>prior {
            rows.append(Row("more-time","Give me more time","tortoise",detail:time){e in
                e.clock.step=nextSpeed;e.resumeSpeed=nil;e.pop()
            })
        }
        rows.append(pauseRow())
        if action != nil {
            rows.append(Row("setup-again","Return to setup","switch.2",detail:"Review first"){e in
                var p=ViewPage("leave-step","Return to setup?",
                    "Release the switch and leave this step. Unconfirmed choices may be lost.",[
                    e.backRow("Stay"),
                    Row("leave","Leave this step","arrow.left"){e in e.action?(.setup)}
                ],target:e.context)
                p.isReview=true;e.page(p)
            })
        }
        page(ViewPage("resume-scan","Take your time","Return at your usual pace or slow this session. Nothing has been approved.",rows,target:context),replace:returning)
    }
    func select(_ i:Int,direct:Bool=false){
        guard shown.indices.contains(i) else {return}
        if direct {clock.stop()}
        status=""
        let row=shown[i]
        row.run(self)
    }
    func home(_ note:String=""){
        missedScan=nil
        if let prior=resumeSpeed {clock.step=prior;resumeSpeed=nil}
        isWorking=false
        routeStart=false
        let target=port.target()
        if toolsOpen {rewriteRuntime?.clear();toolsOpen=false}
        if activeWords != nil {closeWords()}
        if rewriteSelection != nil {rewriteRuntime?.clear();rewriteSelection=nil}
        if let saved=recovery,saved.after.target != target {recovery=nil}
        if lastApp != target?.app {next.observe(nil);lastApp=target?.app}
        var rows=[Row]()
        if let plan=guided,plan.route.steps.indices.contains(plan.index) {
            let c=plan.route.steps[plan.index]
            rows.append(Row("continue",c.label,"arrow.forward.circle.fill",detail:"Step \(plan.index+1) of \(plan.route.steps.count)"){e in e.follow(c)})
        } else if settings.learning,recording==nil,let prediction=next.prediction {
            let c=prediction.cue
            rows.append(Row("guess",c.label,"sparkles",detail:"Suggestion · \(prediction.support)/\(prediction.examples)"){e in e.suggest(c)})
        }
        rows += [
            Row("controls","Controls","square.dashed"){e in e.load(.controls)},
            Row("type",draft.isEmpty ? "Write":"Resume writing","keyboard",detail:draft.isEmpty ? "":"Draft"){e in e.write()},
            Row("grid","Point by grid","square.grid.3x3"){e in e.beginPoint()},
            Row("lines","Point by line","scope"){e in e.aim()},
            Row("keys","Keys & shortcuts","command"){e in e.keys()},
            Row("switch","Apps & windows","macwindow.on.rectangle"){e in e.apps()},
            Row("menu","Menus","menubar.rectangle"){e in e.load(.menus)},
            Row("scroll","Scroll","arrow.up.and.down"){e in e.scroll()},
            Row("routes",recording != nil ? "Finish teaching" : guided != nil ? "Route options":"My routes","point.3.connected.trianglepath.dotted"){e in e.routes()},
            Row("settings","Setup","slider.horizontal.3"){e in e.setup()},
            pauseRow()
        ]
        if rewriteRuntime != nil,recording==nil,guided==nil {
            let position=rows.firstIndex(where:{$0.id=="type"}) ?? rows.count
            rows.insert(Row("my-tools","My tools","wrench.and.screwdriver",detail:"Teach by example"){e in e.controlTools()},at:position)
        }
        if wordStorage != nil,recording==nil,guided==nil,let t=target,!t.secure {
            let position=rows.firstIndex(where:{$0.id=="grid"}) ?? rows.count
            rows.insert(wordButton(t),at:position)
        }
        if rewriteRuntime != nil,rewriteShelf != nil,port is SelectionPort,recording==nil,guided==nil {
            let position=rows.firstIndex(where:{$0.id=="routes"}) ?? rows.count
            rows.insert(Row("rewrite","Rewrite selection","text.badge.checkmark",detail:"Teach or reuse"){e in e.rewrites()},at:position)
        }
        if timingBook != nil {
            let position=rows.firstIndex(where:{$0.id=="grid"}) ?? 0
            rows.insert(Row("rings","Choose by ring","circle.dotted"){e in e.load(.controls,rings:true)},at:position)
        }
        let warning=profile.protected ? "Settings are protected. Existing data is unchanged." : ""
        let info=recording.map{$0.count==16 ? "Teaching full. Finish teaching to review the 16 saved steps." : "Teaching · \($0.count) steps. Text becomes a blank."} ?? "Choose an action. Nothing happens while you wait."
        let message = !note.isEmpty ? note : !warning.isEmpty ? warning : (quickHistory==nil ? info:"Quick choice on · My tools to inspect or stop. "+info)
        page(ViewPage("home",target?.headline ?? "One Button",message,rows,target:target),root:true)
    }
    func fresh(_ saved:Target?)->Target? {
        guard port.trusted,let actual=port.target(),actual.pid>0 else {invalidate("No target. Check access or choose an app.");return nil}
        guard saved==nil || saved==actual else {invalidate("The target changed. Review it again.");return nil}
        return actual
    }
    func load(_ area:Area,rings:Bool=false,tools:Bool=false){
        guard let target=fresh(context) else{return}
        guard !target.secure else {invalidate("Protected field. Choose a different app or leave the field.");return}
        let prior=clock.active
        page(ViewPage("loading",area.rawValue,"Reading the available actions.",[
            Row("stop","Cancel","xmark"){e in e.invalidate("Stopped. Nothing changed.")}
        ],target:target))
        let expected=ticket
        port.read(area,for:target){[weak self] result in
            guard let e=self,e.ticket==expected,e.current.id=="loading" else{return}
            guard e.fresh(target) != nil else{return}
            e.stack.removeLast()
            if tools {
                if !prior {e.clock.stop()}
                e.openTools(result,in:area,target:target)
                return
            }
            guard !result.items.isEmpty else{
                e.page(ViewPage("empty",area.rawValue,result.note.isEmpty ? "No actions found. Try the pointer or a key." : result.note,[
                    Row("grid","Point anywhere","scope"){e in e.beginPoint()},
                    Row("keys","Use keys","command"){e in e.keys()},
                    e.homeRow()
                ],target:target))
                return
            }
            var entries=[Row]()
            for (i,c) in result.items.enumerated() {
                let id="control-\(i)"
                entries.append(Row(id,c.label,"rectangle.dashed",detail:c.verb,marker:c.frame,key:c.key){e in
                    e.preview(.use(c,area),target,learnKey:c.key,learnContext:target.app+"."+area.rawValue)
                })
            }
            if !prior {e.clock.stop()}
            if rings && area == .controls {
                e.showRings(RingMap(entries,target),target)
            } else {
                e.catalog(area.rawValue,entries,context:target.app+"."+area.rawValue,note:result.note,target:target,
                          shortcuts:area == .controls || area == .menus)
            }
        }
    }

    func catalog(_ title:String,_ rows:[Row],context:String,note:String="",target:Target?=nil,shortcuts:Bool=false){
        let tree=memory.layout(context:context,keys:rows.map{$0.key},step:clock.step,extra:clock.extra)
        let suggestion=shortcuts ? quickHint(rows,tree):nil
        branch(title,rows,tree,note,target,hint:suggestion)
    }
    func branch(_ title:String,_ items:[Row],_ tree:AccessPlan,_ note:String,_ target:Target?,hint:QuickHint?=nil){
        var entries=[Row]()
        for x in tree.isLeaf ? [tree] : tree.children {
            let first=x.span.lowerBound,last=x.span.upperBound-1
            if x.isLeaf {entries.append(items[first])}
            else {
                let lead=items[first].title,tail=items[last].title
                let label=String(lead.prefix(13))+" … "+String(tail.prefix(13))
                let detail="\(first+1)–\(last+1)"
                entries.append(Row("range-\(first)-\(last)",label,"square.grid.2x2",detail:detail){e in e.branch(title,items,x,note,target)})
            }
        }
        var info=tree.span.count<=5 ? note : "Choose a group. "+note
        if let hint=hint,items.indices.contains(hint.index),hint.slot>0,hint.slot<=entries.count {
            let original=items[hint.index]
            entries.insert(Row("quick-pick","Quick · "+original.title,"sparkles",detail:"Suggestion · "+original.detail,
                               marker:original.marker){e in original.run(e)},at:hint.slot)
            info="Quick suggestion · "+hint.reason+" · "+note
        }
        var p=ViewPage("list",title,info.isEmpty ? "Choose one to see its effect.":info,entries+[backRow(),homeRow()],target:target)
        if tree.span.count<=5 {p.emphasis=String(tree.span.count)+" choices"}
        page(p)
    }
    func preview(_ intent:Intent,_ target:Target,learnKey:String?=nil,learnContext:String?=nil){
        guard fresh(target) != nil else{return}
        if target.secure,case .open = intent {} else if target.secure,intent != .key(Stroke("Tab")) && intent != .key(Stroke("Escape")) {
            invalidate("Protected input. Use Tab, Escape or switch apps.")
            return
        }
        var rows=[
            Row("cancel","Go back","arrow.left"){e in
                if case .text=intent {} else {e.routeStart=false}
                e.pop()
            },
            Row("commit",intent.title,"checkmark.circle.fill"){e in
                e.execute(intent,target,key:learnKey,context:learnContext)
            },
            homeRow(),pauseRow()
        ]
        if case let .key(k)=intent,LiveKey.canOffer(k,target),guided==nil,recording==nil {
            rows.append(Row("live-key","Make live key","repeat",detail:"One key per press"){e in e.offerLiveKey(k,target)})
        }
        if let match=ringProposal {
            if !match.round.code.protect {
                rows.insert(recoveryRow(match.round,target,exclude:match.choice),at:2)
            }
            let taps=match.round.code.taps
            let planned=match.round.code.schedule[match.choice]
            rows.append(Row("why","Check timing","waveform",detail:String(taps.count)+" presses"){e in
                let records=taps.indices.map{i in
                    let difference=taps[i]-planned[i]
                    let lag=difference==0 ? "On the mark":String(abs(difference))+" ms "+(difference<0 ? "early":"late")
                    return Row("stamp-"+String(i),String(i+1)+" · "+lag,"timer",detail:"Press at "+String(taps[i])+" ms"){e in e.pop()}
                }
                e.page(ViewPage("trace","Timing for this ring","A match estimates a location. Timing can be wrong. Choose any row to go back.",records+[e.backRow()],target:target))
            })
        }
        var note=intent.note
        var inspect=""
        switch intent {
        case .use,.open,.mouse:
            note=intent.title+" · "+intent.note
            inspect=note.count>70 ? note:""
        case .text(let text):
            note="Insert only. Check the text and current field before you continue."
            inspect=text.count>30 ? text:""
        default:break
        }
        if case let .use(_,area)=intent,keepsChoice(area) {note+=" · Quick choice on"}
        if !inspect.isEmpty {
            let exact=inspect
            rows.append(Row("inspect","Read in parts","text.magnifyingglass"){e in e.inspect(exact,at:0,target:target)})
        }
        var p=ViewPage("review","Confirm in "+target.headline,note,rows,target:target)
        p.isReview=true
        switch intent {
        case let .mouse(_,point,dest):p.aim=dest ?? point;p.from=dest == nil ? nil:point
        case let .use(c,_):p.aim=c.frame?.mid
        case let .text(value):p.draft=value
        default:break
        }
        page(p)
    }
    func inspect(_ value:String,at offset:Int,target:Target,replace:Bool=false){
        let width=28
        let end=min(value.count,offset+width)
        let segment=String(value.dropFirst(offset).prefix(width))
        var rows=[backRow("Back to review")]
        if end<value.count {
            rows.append(Row("next","Next part","chevron.right"){e in e.inspect(value,at:end,target:target,replace:true)})
        }
        if offset>0 {
            rows.append(Row("prev","Previous part","chevron.left"){e in e.inspect(value,at:offset-width,target:target,replace:true)})
        }
        var p=ViewPage("inspect","Reading for "+target.headline,"Characters "+String(offset+1)+"–"+String(end)+" of "+String(value.count)+". A space appears as ␣.",rows+[homeRow()],target:target)
        p.draft=segment.replacingOccurrences(of:" ",with:"␣")
        page(p,replace:replace)
    }
    private func execute(_ intent:Intent,_ target:Target,key:String?,context:String?){
        guard !isWorking,current.id=="review",fresh(target) != nil else{return}
        isWorking=true
        let fromGuide=routeStart
        routeStart=false
        let keepScanning=clock.active
        clock.stop()
        page(ViewPage("busy","Checking "+target.headline,"Checking the current context before acting.",[],target:target))
        let proof=ticket
        port.act(intent,at:target) { [weak self] response in
            guard let e=self,e.ticket==proof,e.isWorking else{return}
            e.isWorking=false
            e.lastAction=response
            let approved=response.accepted
            if approved {
                if case let .use(c,area)=intent,e.keepsChoice(area),let prior=e.quickHistory {
                    e.quickHistory=e.rewriteRuntime?.approved(prior,c.label)
                }
                if let context=context {e.memory.note(context:context,key:key)}
                if e.settings.learning { e.next.observe(Cue(intent)) }
                if e.recording != nil,let cue=Cue(intent),e.recording!.count<16 {e.recording?.append(cue)}
                if case .text(let s)=intent {
                    e.previousText=(s,target)
                    e.draft="";e.draftHistory=[];e.draftAnchor=nil;e.upper=false
                }
                if fromGuide,let guided=e.guided,guided.route.steps[guided.index]==Cue(intent){e.advanceRoute()}
            }
            if keepScanning && approved {e.clock.start(1,now:e.time())}
            if response.kind == .uncertain {
                e.guided=nil
                e.page(ViewPage("uncertain","Check before continuing",response.message,[
                    e.homeRow(),e.pauseRow()
                ],target:e.port.target()),root:true)
            } else {
                e.home(response.message)
            }
        }
    }
}
