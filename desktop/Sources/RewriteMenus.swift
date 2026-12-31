import Foundation

extension Engine {
    func rewrites(){
        guard let t=fresh(context),!t.secure,rewriteRuntime != nil,let shelf=rewriteShelf else{
            home("Choose ordinary selected text in an editable text area.");return
        }
        let prior=recovery
        let message=shelf.protected ? "Library protected. No stored rewrites will be changed." :
            "Select a block of ordinary text. Read access requires a separate choice."
        var rows=[Row("inspect","Use selection","text.cursor",detail:"Review access"){e in e.readRequest(t)}]
        rows.append(Row("word-edit","Fix selected wording","pencil",detail:"Keep later lines"){e in
            e.readRequest(t,wordEdit:true)
        })
        if let d=port as? Practice,d.appIndex==0 {
            rows.append(Row("example","Try credits","film",detail:"Practice notebook"){e in
                var p=ViewPage("rewrite-sample","Use the practice notebook?",
                    "This replaces only the practice text with four invented credits and selects those lines. Notebook Undo is available.",[
                    e.backRow("Cancel"),
                    Row("load","Load sample","film"){e in
                        guard let d=e.port as? Practice,e.fresh(t) != nil,!t.secure,let sample=e.rewriteRuntime?.sample() else{return}
                        d.loadCredits(sample)
                        guard let updated=e.port.target() else{e.home();return}
                        e.recovery=nil
                        e.readRequest(updated,root:true)
                    }
                ],target:t)
                p.isReview=true;e.page(p)
            })
        }
        if let undo=prior,undo.after.target==t {
            rows.append(Row("restore","Restore selection","arrow.uturn.backward",detail:"Check exact match"){e in
                e.readRequest(t,restoring:true)
            })
            rows.append(Row("forget","Forget original","trash",detail:"Drop restore data"){e in
                e.recovery=nil;e.home("Previous selection removed from memory.")
            })
        }
        rows.append(Row("help","How it works","questionmark.circle"){e in
            let note="Choose fields from one line in the order you want. Resolve ambiguities on real examples. Missing fields keep the whole original line."
            e.page(ViewPage("rewrite-how","Teach a rewrite",note,[e.backRow(),e.homeRow()],target:t))
        })
        rows.append(homeRow());rows.append(pauseRow())
        page(ViewPage("rewrite","Rewrite in "+t.headline,message,rows,target:t))
    }

    private func readRequest(_ t:Target,restoring:Bool=false,root:Bool=false,wordEdit:Bool=false){
        guard fresh(t) != nil,!t.secure else{return}
        let title=restoring ? "Compare selection in ":"Read selection in "
        let note=restoring ? "Select the previous result at the same position. Read it now to compare before restoring." :
           "Read up to 4,096 units of selected plain text locally. Labels may be visible or spoken. Exclude sensitive material."
        var p=ViewPage("rewrite-read",title+t.headline+"?",note,[
            Row("cancel","Cancel","xmark"){e in e.home()},
            Row("read","Read selection","doc.text.magnifyingglass"){e in e.startReading(t,restore:restoring,wordEdit:wordEdit)}
        ],target:t)
        p.isReview=true
        page(p,root:root)
    }
    private func startReading(_ t:Target,restore:Bool,wordEdit:Bool){
        guard current.id=="rewrite-read",!isWorking,!t.secure,fresh(t) != nil,
              let adapter=port as? SelectionPort,let core=rewriteRuntime,let shelf=rewriteShelf else{return}
        isWorking=true
        let item=adapter.selectedText(at:t,checking:restore ? recovery?.after:nil)
        isWorking=false
        guard let selection=item,selection.target==t,port.target()==t else{
            home("Select a single plain-text block in a supported editable area. No change was made.");return
        }
        if restore {
            guard let prior=recovery,prior.after==selection else{
                home("The selection does not match the prior result at its original position.");return
            }
            rewriteSelection=selection
            selectionReview(selection,after:prior.original,changed:nil,held:nil,frame:nil)
            return
        }
        if wordEdit {
            guard let view=core.passage(selection.text) else{
                home("Choose some words to edit. No change was made.");return
            }
            rewriteSelection=selection
            rewritePage(view)
            return
        }
        guard let view=core.open(selection.text,library:shelf.value,step:clock.step,mode:settings.learning ? "time":"first") else {
            home("Choose 1 to 64 shorter lines of ordinary text. No change was made.");return
        }
        rewriteSelection=selection
        rewritePage(view)
    }
    private func rewritePage(_ view:RewriteFrame){
        guard let s=rewriteSelection,fresh(s.target) != nil,!s.target.secure else{return}
        if let request=view.effect {
            switch request.kind {
            case "close":home("Closed the draft. No replacement requested.")
            case "review":
                guard let after=request.after,plainRewrite(after),!sameUnits(s.text,after),let count=request.changed,count>0 else{
                    home("This result cannot be applied.");return
                }
                selectionReview(s,after:after,changed:count,held:request.missing,frame:view)
            case "remember","forget":
                guard let proposed=request.library,let shelf=rewriteShelf,!shelf.protected else{
                    home("Saved rewrites protected. The original text is unchanged.");return
                }
                let remove=request.kind=="forget"
                let whereSaved=isPracticing ? "In this practice session only.":"In your local rewrites file."
                let detail=remove ? "Remove saved rewrite "+String(request.number ?? 0)+"? This cannot be undone." :
                    "\(request.parts ?? 0) parts, \(request.remaining ?? 0) possible meanings. No source text or exceptions. "+whereSaved
                var p=ViewPage("rewrite-save",remove ? "Forget this rewrite?":"Remember this technique?",detail,[
                    Row("cancel","Cancel","xmark"){e in e.returnToRewrite(view,false)},
                    Row("commit",remove ? "Forget":"Save rewrite",remove ? "trash":"bookmark"){e in
                        guard e.current.id=="rewrite-save",e.fresh(s.target) != nil,
                              let core=e.rewriteRuntime,let live=e.rewriteShelf else{return}
                        do{
                            try live.update(proposed,runtime:core)
                            e.returnToRewrite(view,true)
                        }catch{
                            e.returnToRewrite(view,false)
                            e.status="Could not verify storage. Check the library.";e.display?()
                        }
                    }
                ],target:s.target)
                p.isReview=true
                page(p,replace:true)
            default:home("No supported action. Original text kept.")
            }
            return
        }
        let rows=view.items.map{item in
            var row=Row("rw-"+item.id,item.title,"arrow.right",detail:item.detail){e in
                guard let previous=e.rewriteSelection,e.fresh(previous.target) != nil else{return}
                guard let frame=e.rewriteRuntime?.pick(item.id,view.serial) else{
                    e.home("These choices are no longer current. Original text kept.");return
                }
                e.rewritePage(frame)
            }
            if view.words==true {row.messagePreview=item.draft}
            if let draft=item.draft {
                row.preview=view.words==true ? String(draft.prefix(74))+(draft.count>74 ? "…":"") :
                    String(view.original.prefix(34))+"   →   "+String(draft.prefix(42))
            }
            return row
        }
        var p=ViewPage("rewrite-editor",view.title,view.note,rows,target:s.target)
        p.isReview=view.review
        p.wording(view)
        let line=view.original.replacingOccurrences(of:"\t",with:"⇥")
        let next=view.proposed.replacingOccurrences(of:"\t",with:"⇥")
        let short=String(line.prefix(38))+(line.count>38 ? "…":"")
        let proposed=String(next.prefix(32))+(next.count>32 ? "…":"")
        if view.words==true {
            if ["writing","letters","groupsInput"].contains(view.key){p.draft=String(next.suffix(52))}
            else if !next.isEmpty || view.items.contains(where:{$0.draft != nil}) {p.draft=String(next.prefix(74))+(next.count>74 ? "…":"")}
        }
        else if view.key=="read" {p.draft=view.emphasis}
        else if view.key=="probe"{p.draft="Invented    "+line}
        else if view.key=="writing"{p.draft=String(next.suffix(48))}
        else if view.key=="ask"{p.draft="Line \(view.line+1)   "+line}
        else{p.draft=next.isEmpty ? short:short+"   →   "+proposed}
        page(p,replace:true)
    }
    private func returnToRewrite(_ frame:RewriteFrame,_ accepted:Bool){
        guard let view=rewriteRuntime?.finish(accepted,frame.serial) else{
            home("Review expired. Check the selection.");return
        }
        rewritePage(view)
    }

    private func selectionReview(_ s:Selection,after:String,changed:Int?,held:Int?,frame:RewriteFrame?){
        let title=(frame==nil ? "Restore in ":"Replace in ")+s.target.headline+"?"
        let note=changed.map{"\($0) lines change. \(held ?? 0) missing. "} ?? "Restore original wording. "
        func marked(_ v:String)->String{
            v.replacingOccurrences(of:"\r",with:"␍").replacingOccurrences(of:"\n",with:"␊").replacingOccurrences(of:"\t",with:"⇥")
        }
        let before=marked(s.text),result=marked(after)
        var p=ViewPage("rewrite-authorize",title,note+"Replace the complete selection as plain text. Formatting can be lost. Check both texts.",[
            Row("cancel","Cancel","xmark"){e in
                if let frame=frame{e.returnToRewrite(frame,false)}
                else{e.home("Restore canceled.")}
            },
            Row("before","Read original","text.justify.left",detail:"\(s.text.utf16.count) units"){e in e.inspect(before,at:0,target:s.target)},
            Row("after","Read replacement","text.justify.left",detail:"\(after.utf16.count) units"){e in e.inspect(result,at:0,target:s.target)},
            Row("commit",frame==nil ? "Restore original":"Replace selection","checkmark"){e in
                e.applyRewrite(s,after,restoring:frame==nil)
            }
        ],target:s.target)
        p.draft=String(result.prefix(66))+(result.count>66 ? "…":"")
        p.isReview=true
        page(p,replace:true)
    }
    private func applyRewrite(_ s:Selection,_ after:String,restoring:Bool){
        guard current.id=="rewrite-authorize",!isWorking,rewriteSelection==s,!s.target.secure,
              let a=port as? SelectionPort,let expected=Selection(s.target,s.start,after),fresh(s.target) != nil else{return}
        guard a.selectedText(at:s.target,checking:s)==s else{
            lastAction = .no("The selected text or its range changed. Nothing sent.")
            home(lastAction!.message)
            return
        }
        isWorking=true
        clock.stop()
        page(ViewPage("busy","Checking the selection","One request. No automatic retry.",[],target:s.target))
        let token=ticket
        let receipt=a.rewrite(s,with:after)
        guard ticket==token else{return}
        isWorking=false
        lastAction=receipt
        if receipt.kind != .refused {
            recovery=restoring && receipt.accepted ? nil:Recovery(after:expected,original:s.text)
        }
        next.observe(nil)
        home(receipt.message)
        if receipt.kind == .uncertain {
            page(ViewPage("uncertain","Check before continuing",receipt.message,[homeRow(),pauseRow()],target:port.target()),root:true)
        }
    }
}
