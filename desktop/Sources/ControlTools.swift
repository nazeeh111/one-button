import Foundation

// A lesson is a list of confirmed word sets. The interpreter receives no
// AX handles, app identity or field values. Only this host can open review.
extension Engine {
    func controlTools(){
        let target=context
        var rows=[Row]()
        if let t=target,!t.secure {
            rows.append(Row("on-screen","Window controls","macwindow",detail:t.name){e in e.load(.controls,tools:true)})
            rows.append(Row("in-menu","Menu commands","menubar.rectangle",detail:t.name){e in e.load(.menus,tools:true)})
        }
        rows.append(Row("manage-tools","Inspect or forget","list.bullet",detail:"No app access"){e in
            e.openTools(Observation([]),in:.controls,target:nil)
        })
        rows.append(Row("quick","Quick choice","sparkles",detail:quickHistory==nil ? "Off":"On · inspect or stop"){e in
            guard let frame=e.rewriteRuntime?.quickMenu(e.quickHistory) else{e.invalidate("Could not read recent choices.");return}
            e.toolsOpen=true
            e.showQuick(frame)
        })
        rows.append(homeRow())
        let note=rows.count>3 ? "Teach with action names. Examples follow you between apps until you disconnect." :
            "No available window here. You can still inspect or forget your examples."
        page(ViewPage("tool-source","My tools",note,rows,target:target))
    }
    func keepsChoice(_ area:Area)->Bool {
        quickHistory != nil && recording==nil && guided==nil && (area == .controls || area == .menus)
    }
    func quickHint(_ items:[Row],_ tree:AccessPlan)->QuickHint? {
        guard let raw=quickHistory,recording==nil,guided==nil else{return nil}
        return rewriteRuntime?.hint(raw,items.map{$0.title},tree:tree,step:clock.step,extra:clock.extra,policy:memory.policy)
    }
    private func showQuick(_ frame:RewriteFrame){
        guard toolsOpen else{return}
        quickHistory=frame.quick
        if frame.effect != nil {
            home(quickHistory==nil ? "Quick choice is off.":"Quick choice on. Use Controls or Menus.")
            return
        }
        let serial=frame.serial
        let rows=frame.items.map{v in
            Row("quick-"+v.id,v.title,"chevron.right",detail:v.detail){e in
                guard e.current.id=="quick-options",e.toolsOpen,let next=e.rewriteRuntime?.pick(v.id,serial)
                    else{e.invalidate("Check Quick choice again.");return}
                e.showQuick(next)
            }
        }
        var p=ViewPage("quick-options",frame.title,frame.note,rows)
        p.isReview=frame.review
        if !frame.proposed.isEmpty {
            p.draft=frame.proposed;p.messageText=frame.proposed;p.messageLabel=frame.title
        }
        page(p,replace:current.id=="quick-options")
    }
    func openTools(_ observation:Observation,in area:Area,target:Target?){
        let items=Array(observation.items.prefix(256))
        let limited=observation.partial || observation.items.count>items.count
        guard let runtime=rewriteRuntime,
              let frame=runtime.openTools(items.map{$0.label},library:toolShelf,partial:limited)
        else{invalidate("Could not read these tools. No request made.");return}
        toolsOpen=true
        showTools(frame,items:items,area:area,target:target)
    }
    private func showTools(_ frame:RewriteFrame,items:[Control],area:Area,target:Target?){
        guard toolsOpen,let runtime=rewriteRuntime,let book=frame.tools else{
            invalidate("Could not continue. No request made.");return
        }
        toolShelf=book
        if let effect=frame.effect {
            if effect.kind=="close" {home();return}
            guard effect.kind=="inspectControl",let i=effect.index,items.indices.contains(i),
                  let t=target,port.stillHere(items[i],in:area,at:t),
                  let restored=runtime.finish(false,frame.serial),restored.effect==nil else{
                invalidate("The control changed. Check the current list.");return
            }
            // Give Go back a fresh menu. Cancel, rest and every effect are
            // still handled by the ordinary host, including its final check.
            showTools(restored,items:items,area:area,target:t)
            let c=items[i]
            preview(.use(c,area),t,learnKey:c.key,learnContext:t.app+"."+area.rawValue)
            return
        }
        let serial=frame.serial
        let rows=frame.items.map{v->Row in
            let linked=v.control.flatMap{items.indices.contains($0) ? items[$0]:nil}
            let detail=linked.map{[$0.verb,$0.role,v.detail].filter{!$0.isEmpty}.joined(separator:" · ")} ?? v.detail
            let symbol=v.id=="back" ? "arrow.left":v.id=="exit" ? "house":v.id=="forget" ? "trash":"chevron.right"
            return Row("tool-"+v.id,v.title,symbol,detail:detail,marker:linked?.frame){e in
                guard e.toolsOpen,e.current.id=="tools" else{return}
                if let t=target {
                    guard !t.secure,e.fresh(t) != nil else{return}
                }
                if ["keep","yes","no"].contains(v.id) {
                    guard let c=linked,let t=target,e.port.stillHere(c,in:area,at:t) else{
                        e.invalidate("Control changed. No example kept.");return
                    }
                }
                guard let next=e.rewriteRuntime?.pick(v.id,serial) else{
                    e.invalidate("The choices changed. Check your tools.");return
                }
                e.showTools(next,items:items,area:area,target:target)
            }
        }
        let empty=items.isEmpty && target != nil && frame.key=="tools"
        let note=empty ? "No available controls here. Inspect your tools or close and try another window.":frame.note
        var p=ViewPage("tools",frame.title,note,rows,target:target)
        p.isReview=frame.review
        if !frame.proposed.isEmpty {
            p.draft=frame.proposed
            p.messageText=frame.proposed
            p.messageLabel=frame.key=="teach" || frame.key=="seed" ? "Words to teach":frame.title
        }
        page(p,replace:current.id=="tools")
    }
}
