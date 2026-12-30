import Foundation

extension Engine {
    func write(){
        guard let t=fresh(context),!t.secure else {status="Private input fields are excluded.";display?();return}
        if !draft.isEmpty,let old=draftAnchor,old != t {
            page(ViewPage("transfer","Move the draft?","This draft was composed for "+old.name+". Move it to "+t.name+"?",[
                backRow("Cancel"),
                Row("transfer","Use with "+t.name,"arrow.right"){e in e.draftAnchor=t;e.pop();e.write()},
                Row("discard","Discard draft","trash"){e in e.discardDraft()}
            ],target:t))
            return
        }
        draftAnchor=t
        writer(t)
    }
    func writer(_ t:Target,replace:Bool=false){
        var rows=[Row]()
        let symbols=settings.learning ? model?.offers(draft,limit:2) ?? [] : []
        if !draft.isEmpty {
            rows.append(Row("insert","Review text","text.cursor"){e in
                if e.routeStart,e.guided?.route.steps[e.guided!.index] != .write {e.routeStart=false}
                e.preview(.text(e.draft),t)
            })
            rows.append(Row("erase","Delete last","delete.left"){e in
                if !e.draft.isEmpty {e.draftHistory=Array((e.draftHistory+[e.draft]).suffix(64));e.draft.removeLast()}
                e.writer(t,replace:true)
            })
        }
        for (j,offer) in symbols.enumerated() {
            let suffix=upper ? offer.append.prefix(1).uppercased()+offer.append.dropFirst() : offer.append
            let short=String(suffix).replacingOccurrences(of:" ",with:"␣")
            rows.append(Row("predict-\(j)","+ "+short,"sparkles",detail:offer.label){ e in e.appendText(String(suffix),t,branch:false) })
        }
        rows.append(Row("space","Space","space"){e in e.appendText(" ",t,branch:false)})
        let alphabet=Array("abcdefghijklmnopqrstuvwxyz").map(String.init)
        let ranked=settings.learning && settings.mode != PlanPolicy.regular.rawValue ? (model?.letters(draft,alphabet:alphabet) ?? alphabet) : alphabet
        var groups=[(label:String,glyphs:[String])]()
        for first in stride(from:0,to:26,by:6){
            let members=Array(alphabet[first..<min(first+6,26)])
            let glyphs=ranked.filter{members.contains($0)}+(first==24 ? [".",",","?","!"]:[])
            groups.append((members.joined(separator:" ") + (first==24 ? " . , ? !":""),glyphs))
        }
        // The order of alphabet groups stays fixed. The small numbers on
        // the next screen show the actual character selection order.
        for (i,g) in groups.enumerated(){
            rows.append(Row("letters-\(i)",upper ? g.label.uppercased():g.label,"textformat"){e in
                let choices=g.glyphs.map{v in
                    let letter=e.upper ? v.uppercased():v
                    return Row("letter-"+v,letter,"character") {e in e.appendText(letter,t,branch:true)}
                }
                var p=ViewPage("letters","Add a letter","Only the draft changes.",choices+[e.backRow()],target:t)
                p.draft=e.draft
                e.page(p)
            })
        }
        if wordStorage != nil {rows.append(wordButton(t))}
        rows.append(Row("extras","123 • More","ellipsis"){e in e.extras(t)})
        rows.append(Row("return","Save for later","arrow.uturn.left"){e in e.routeStart=false;e.home("Draft kept in memory.")})
        var p=ViewPage("writer","Writing for "+t.name,"No clipboard. A separate review inserts the exact text.",rows,target:t)
        p.draft=draft
        page(p,replace:replace)
    }
    func appendText(_ text:String,_ t:Target,branch:Bool) {
        guard draft.utf16.count+text.utf16.count<=512 else {status="Draft full. Review it before adding more.";display?();return}
        draftHistory=Array((draftHistory+[draft]).suffix(64))
        draft+=text
        upper=false
        if branch {stack.removeLast()}
        writer(t,replace:true)
    }
    func extras(_ t:Target){
        var rows=[Row]()
        rows.append(Row("capital",upper ? "Lowercase":"Capital next","shift"){e in
            e.upper.toggle();e.stack.removeLast();e.writer(t,replace:true)
        })
        for (i,label) in ["12345","67890","@_-.+","/:?=&%","'\";!#","()[]{}","$€£*~","^<>|,\\`"].enumerated(){
            rows.append(Row("symbols-\(i)",Array(label).map(String.init).joined(separator:" "),"number"){e in
                let group=label.map{ch in
                    Row("char-"+String(ch),String(ch),"character"){e in
                        e.stack.removeLast()
                        e.appendText(String(ch),t,branch:true)
                    }
                }
                var p=ViewPage("symbols","Add a symbol","Choose a character.",group+[e.backRow()],target:t)
                p.draft=e.draft
                e.page(p)
            })
        }
        if !draftHistory.isEmpty {rows.append(Row("unwrite","Undo last input","arrow.uturn.backward"){e in
            e.draft=e.draftHistory.removeLast();e.stack.removeLast();e.writer(t,replace:true)
        })}
        if !draft.isEmpty {rows.append(Row("discard","Discard draft","trash"){e in e.discardDraft()})}
        if let last=previousText {
            rows.append(Row("last","Last insert","arrow.counterclockwise"){e in
                var actions=[e.backRow("Cancel")]
                if e.draft.isEmpty {
                    actions.append(Row("restore","Restore draft","arrow.uturn.backward"){e in
                        e.draft=last.text;e.draftHistory=[];e.draftAnchor=last.forTarget
                        e.home("Restored only. Check the app before inserting again.")
                    })
                }
                actions.append(Row("forget","Forget text","trash"){e in
                    e.previousText=nil;e.home("Previous text forgotten.")
                })
                let note=e.draft.isEmpty ? "Restore only if the last insertion needs correction.":"Clear the current draft before restoring earlier text."
                e.page(ViewPage("previous","Last insert for "+last.forTarget.name,note,actions,target:t))
            })
        }
        var p=ViewPage("extras","More characters","Choose a group or change case.",rows+[backRow()],target:t)
        p.draft=draft
        page(p)
    }
    func discardDraft(){
        page(ViewPage("discard","Discard this draft?","This removes the temporary draft from the bar.",[
            backRow("Keep it"),
            Row("erase-draft","Discard","trash"){ e in
                e.draft="";e.upper=false;e.draftHistory=[];e.draftAnchor=nil;e.routeStart=false
                e.home("Draft discarded.")
            }
        ],target:context))
    }

    func routes(){
        var rows=[Row]()
        if let suspended=suspendedTeaching {
            rows.append(Row("resume-teach","Resume teaching","record.circle",detail:String(suspended.count)+" steps"){e in
                e.suspendedTeaching=nil;e.recording=suspended;e.guided=nil;e.home("Teaching resumed.")
            })
            rows.append(Row("abandon","Stop teaching","xmark"){e in e.suspendedTeaching=nil;e.home("Teaching stopped. Nothing saved.")})
        }else if let steps=recording {
            if !steps.isEmpty {
                let route=Route(steps:steps)
                rows.append(Row("finish","Review route","list.number",detail:"\(steps.count) steps"){e in e.showRoute(route,save:true)})
                rows.append(Row("remove","Remove last step","delete.left"){e in e.recording?.removeLast();e.stack.removeLast();e.routes()})
            }
            rows.append(Row("abandon","Stop teaching","xmark"){e in e.recording=nil;e.home("Teaching stopped. Nothing saved.")})
        }else if let path=guided {
            rows.append(Row("current","Continue","arrow.forward.circle",detail:"\(path.index+1) of \(path.route.steps.count)"){e in
                e.follow(path.route.steps[path.index])
            })
            rows.append(Row("skip","Skip this step","forward.end"){e in e.startFreshStep(skip:true)})
            rows.append(Row("stop","End route","xmark"){e in e.guided=nil;e.routeStart=false;e.home("Route ended.")})
        }else{
            if settings.routes.count<12 {
                rows.append(Row("teach","Teach a route","plus.circle"){e in e.teach()})
            }
            rows.append(Row("builtins","Examples","book"){e in
                let examples:[(String,[Cue])]=[
                    ("Find words",[.key("F",1),.write,.key("G",1),.key("Escape",0)]),
                    ("Look up a page",[.key("L",1),.write,.key("Return",0)]),
                    ("Side by side",[.tile(Tile.left.rawValue),.tile(Tile.right.rawValue)]),
                    ("Review and mark",[.key("Right",10),.key("B",1),.key("Right",0)])
                ]
                e.page(ViewPage("examples","Example routes","Inspect the steps. You can change apps between steps.",examples.enumerated().map{ i,r in
                    Row("example-\(i)",r.0,"list.number"){e in e.showRoute(Route(steps:r.1))}
                }+[e.backRow()],target:e.context))
            })
            for (i,r) in settings.routes.enumerated(){
                rows.append(Row("route-\(i)",r.title,"list.number",detail:String(i+1)){e in e.showRoute(r,saved:i)})
            }
        }
        let note=recording==nil ? "No automatic playback. Review each step in its destination." : "Keys, moves and scrolls are exact. For apps, controls, points and writing, choose afresh."
        let title=recording==nil ? "My routes":"Teaching · \(recording!.count) of 16"
        page(ViewPage("routes",title,note,rows+[homeRow()],target:context))
    }
    func teach(){
        let note="Save up to 16 steps. Keys, moves and scrolls are visible. Writing, apps, points and controls become blanks."
        page(ViewPage("teach","Teach a route?",note,[
            backRow("Cancel"),
            Row("begin","Start teaching","record.circle"){e in e.guided=nil;e.recording=[];e.home("Teaching. Finish in My routes.")}
        ],target:context))
    }
    func showRoute(_ route:Route,save:Bool=false,saved:Int?=nil){
        guard route.valid else {invalidate("Route unavailable.");return}
        var rows=[Row]()
        if save {
            rows.append(Row("save",isPracticing ? "Keep for practice":"Save on this Mac","bookmark"){e in
                var copy=e.settings
                copy.routes.append(route)
                do {
                    try e.profile.update(copy)
                    e.recording=nil
                    e.home(e.isPracticing ? "Practice route kept in this session.":"Route saved on this Mac.")
                }catch{e.status="Could not save the route.";e.display?()}
            })
        }else{
            rows.append(Row("begin","Guide me","play.circle"){e in
                e.guided=(route,0);e.recording=nil;e.home("Review each step or choose a different action.")
            })
        }
        rows.append(Row("inspect","Inspect steps","list.number"){e in
            let items=route.steps.enumerated().map{i,step in Row("step-\(i)","\(i+1). "+step.label,"chevron.backward"){e in e.pop()} }
            e.catalog("Route steps",items,context:"steps",note:"Choosing a step returns without running it.",target:e.context)
        })
        if let i=saved {
            rows.append(Row("forget","Forget route","trash"){e in
                e.page(ViewPage("forget","Forget route \(i+1)?","This removes the saved steps from this device.",[
                    e.backRow("Cancel"),Row("clear","Remove route","trash"){e in
                        var data=e.settings
                        guard data.routes.indices.contains(i),data.routes[i]==route else {e.invalidate("Route changed.");return}
                        data.routes.remove(at:i)
                        do {try e.profile.update(data);e.home("Route removed.")}
                        catch {e.status="Could not update saved routes.";e.display?()}
                    }
                ],target:e.context))
            })
        }
        var p=ViewPage("route","\(route.steps.count) steps",save ? "Only save keys you are comfortable keeping locally.":"Every step waits for your decision.",rows+[backRow(),homeRow()],target:context)
        p.draft=route.steps.map{$0.label}.joined(separator:" → ")
        page(p)
    }
    func suggest(_ cue:Cue) {
        guard let t=fresh(context) else{return}
        switch cue {
        case .write:write()
        case .chooseApp:appList(running:false,t)
        case .chooseItem(let name):
            if let area=Area(rawValue:name){load(area)}
            else{invalidate("This type of control is unavailable.")}
        case .choosePoint:beginPoint()
        default:if let intent=cue.intent {preview(intent,t)}
        }
    }
    func follow(_ cue:Cue){
        guard let guide=guided,guide.route.steps.indices.contains(guide.index),guide.route.steps[guide.index]==cue else {invalidate("This route changed.");return}
        routeStart=true
        suggest(cue)
    }
    func advanceRoute(){
        if var g=guided {
            g.index+=1
            guided=g.index<g.route.steps.count ? g:nil
        }
    }
    func startFreshStep(skip:Bool){if skip{advanceRoute()};routeStart=false;home("Continue when ready.")}
}
